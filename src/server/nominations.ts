import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { arrivals, nominations, papers, scribeProfiles, users } from "@/db/schema";
import { canActivateStandby } from "@/domain/status";
import { notice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { type Flags, getFlags } from "./flags";
import { isId } from "./ids";
import { coordinatorsOf, notify } from "./notify";
import { type NominationWithCheck, loadNominations } from "./paper-status";
import { getPaper } from "./papers";

export type Kind = "MAIN" | "STANDBY";
export const KINDS: Kind[] = ["MAIN", "STANDBY"];

type Nomination = typeof nominations.$inferSelect;
export type NominationRow = NominationWithCheck & {
  scribeName: string;
  officerName: string | null;
  flags: Flags;
  arrival: { arrivedAt: Date; idChecked: boolean } | null;
};
export type ScribeOption = { id: string; name: string; scribeClass: number; languages: string[]; flags: Flags };

export type NominationBoard = {
  live: NominationRow[];
  /** Declined, withdrawn and rejected nominations are kept. */
  history: NominationRow[];
  openPlaces: Kind[];
  /** The standby who may be asked to take over now, if any. */
  takeover: NominationRow | null;
};

const isLive = (row: Pick<Nomination, "response" | "approval">) =>
  (row.response === "INVITED" || row.response === "ACCEPTED") && row.approval !== "REJECTED";

/** After a standby has taken over, no place is open. */
function openPlaces(rows: Pick<Nomination, "kind" | "response" | "approval" | "activatedAt">[]): Kind[] {
  const live = rows.filter(isLive);
  if (live.some((row) => row.activatedAt)) return [];
  return KINDS.filter((kind) => !live.some((row) => row.kind === kind));
}

export async function getNominations(db: Db, user: SessionUser, paperId: string): Promise<NominationBoard | null> {
  if (!(await getPaper(db, user, paperId))) return null;
  const rows = await db
    .select({
      nomination: nominations,
      scribeName: users.name,
      arrival: { arrivedAt: arrivals.arrivedAt, idChecked: arrivals.idChecked },
    })
    .from(nominations)
    .innerJoin(users, eq(users.id, nominations.scribeId))
    .leftJoin(arrivals, eq(arrivals.nominationId, nominations.id))
    .where(eq(nominations.paperId, paperId))
    .orderBy(asc(nominations.kind), desc(nominations.createdAt), asc(nominations.id));
  const officers = new Map(
    (await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "OFFICER"))).map((o) => [o.id, o.name]),
  );
  const flags = await getFlags(db, rows.map(({ nomination }) => ({ paperId, scribeId: nomination.scribeId })));
  const withChecks = new Map((await loadNominations(db, [paperId])).map((row) => [row.id, row]));
  const all = rows.map(({ nomination, scribeName, arrival }, index): NominationRow => ({
    ...nomination,
    checkId: withChecks.get(nomination.id)?.checkId ?? null,
    checkState: withChecks.get(nomination.id)?.checkState ?? null,
    scribeName,
    arrival,
    officerName: nomination.decidedById ? (officers.get(nomination.decidedById) ?? null) : null,
    flags: flags[index]!,
  }));
  return {
    live: all.filter(isLive),
    history: all.filter((row) => !isLive(row)),
    openPlaces: openPlaces(all),
    takeover: all.find((row) => canActivateStandby(all, row)) ?? null,
  };
}

/** Every scribe with advice for this paper, so a warning can be shown before the student submits. */
export async function listScribeOptions(db: Db, user: SessionUser, paperId: string): Promise<ScribeOption[]> {
  if (!(await getPaper(db, user, paperId))) return [];
  const rows = await db
    .select({ id: users.id, name: users.name, scribeClass: scribeProfiles.currentClass, languages: scribeProfiles.languages })
    .from(users)
    .innerJoin(scribeProfiles, eq(scribeProfiles.userId, users.id))
    .where(eq(users.role, "SCRIBE"));
  rows.sort((a, b) => a.name.localeCompare(b.name)); // Names are encrypted, so the database cannot sort them.
  const flags = await getFlags(db, rows.map(({ id }) => ({ paperId, scribeId: id })));
  return rows.map((row, index) => ({ ...row, flags: flags[index]! }));
}

export type NominateError = "NONE_CHOSEN" | "SAME_SCRIBE" | "ALREADY_ON_PAPER" | "PLACE_TAKEN" | "UNKNOWN_SCRIBE";
export type NominateResult = { ok: true } | { ok: false; error: "NOT_FOUND" } | { ok: false; error: NominateError; kind?: Kind };

/** An empty choice means "not found yet". Warnings never stop a nomination: the officer decides. */
export async function nominate(
  db: Db,
  user: SessionUser,
  paperId: string,
  choice: Partial<Record<Kind, string>>,
): Promise<NominateResult> {
  if (user.role !== "STUDENT" || !isId(paperId)) return { ok: false, error: "NOT_FOUND" };

  return db.transaction(async (tx): Promise<NominateResult> => {
    // Locking the paper makes two submits at the same moment wait for each other.
    const [paper] = await tx
      .select()
      .from(papers)
      .where(and(eq(papers.id, paperId), eq(papers.studentId, user.id)))
      .for("update");
    if (!paper) return { ok: false, error: "NOT_FOUND" };

    const chosen = KINDS.flatMap((kind) => (choice[kind] ? [{ kind, scribeId: choice[kind] }] : []));
    if (chosen.length === 0) return { ok: false, error: "NONE_CHOSEN" };
    if (chosen.length === 2 && chosen[0]!.scribeId === chosen[1]!.scribeId) {
      return { ok: false, error: "SAME_SCRIBE", kind: "STANDBY" };
    }

    const existing = await tx.select().from(nominations).where(eq(nominations.paperId, paperId));
    const open = openPlaces(existing);
    const names: string[] = [];
    for (const { kind, scribeId } of chosen) {
      if (!open.includes(kind)) return { ok: false, error: "PLACE_TAKEN", kind };
      const [scribe] = isId(scribeId)
        ? await tx
            .select({ id: users.id, name: users.name })
            .from(users)
            .innerJoin(scribeProfiles, eq(scribeProfiles.userId, users.id))
            .where(and(eq(users.id, scribeId), eq(users.role, "SCRIBE")))
        : [];
      if (!scribe) return { ok: false, error: "UNKNOWN_SCRIBE", kind };
      if (existing.some((row) => isLive(row) && row.scribeId === scribeId)) {
        return { ok: false, error: "ALREADY_ON_PAPER", kind };
      }
      names.push(scribe.name);
    }

    await tx.insert(nominations).values(chosen.map(({ kind, scribeId }) => ({ paperId, scribeId, kind })));
    for (const scribe of names) await record(tx, user, paperId, "nominated", { scribe });
    await notify(
      tx,
      chosen.map(({ kind, scribeId }) => ({
        userId: scribeId, link: "/scribe", text: notice(`invited.${kind}`, { subject: paper.subject }),
      })),
    );
    return { ok: true };
  });
}

/** The approved standby becomes the scribe for this paper. The paper is Ready only once their check is confirmed. */
export async function activateStandby(db: Db, user: SessionUser, paperId: string, now: Date): Promise<"OK" | "NOT_FOUND" | "NOT_ALLOWED"> {
  if (user.role !== "STUDENT" || !isId(paperId)) return "NOT_FOUND";
  return db.transaction(async (tx) => {
    const [paper] = await tx
      .select()
      .from(papers)
      .where(and(eq(papers.id, paperId), eq(papers.studentId, user.id)))
      .for("update");
    if (!paper) return "NOT_FOUND";
    const rows = await loadNominations(tx, [paperId]);
    const standby = rows.find((row) => canActivateStandby(rows, row));
    if (!standby) return "NOT_ALLOWED";

    await tx.update(nominations).set({ activatedAt: now }).where(eq(nominations.id, standby.id));
    const [scribe] = await tx.select({ name: users.name }).from(users).where(eq(users.id, standby.scribeId));
    await record(tx, user, paperId, "tookOver", { scribe: scribe!.name });
    await notify(tx, [
      {
        userId: standby.scribeId,
        link: standby.checkId ? `/check/${standby.checkId}` : "/scribe",
        text: notice("tookOverScribe", { subject: paper.subject }),
      },
      ...(await coordinatorsOf(tx, paper.centreId)).map((userId) => ({
        userId, link: "/coordinator", text: notice("tookOverCoordinator", { name: user.name, subject: paper.subject }),
      })),
    ]);
    return "OK";
  });
}
