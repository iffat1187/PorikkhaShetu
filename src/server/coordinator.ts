import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import type { Db } from "@/db";
import { arrivals, nominations, papers, users } from "@/db/schema";
import { type StatusResult, activeNomination, paperStatus } from "@/domain/status";
import { addDays, dhakaDate, fromDhaka } from "@/domain/time";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { isId } from "./ids";
import { type NominationWithCheck, loadNominations } from "./paper-status";
import { TimeInput } from "./papers";

export type RosterEntry = {
  paperId: string;
  subject: string;
  room: string;
  startsAt: Date;
  studentName: string;
  status: StatusResult;
  scribe: { nominationId: string; name: string; standby: boolean; confirmed: boolean; approved: boolean } | null;
  arrival: { arrivedAt: Date; idChecked: boolean } | null;
};

/** The scribe who is due to attend, or undefined while nobody has accepted. */
function dueScribe(rows: NominationWithCheck[]) {
  const active = activeNomination(rows);
  return active?.response === "ACCEPTED" && active.approval !== "REJECTED" ? active : undefined;
}

/** One day at the coordinator's own centre: no scribe first, then anyone not approved or not confirmed. */
export async function getRoster(db: Db, user: SessionUser, date: string): Promise<RosterEntry[]> {
  if (user.role !== "COORDINATOR" || !user.centreId) return [];
  const rows = await db
    .select({ paper: papers, studentName: users.name })
    .from(papers)
    .innerJoin(users, eq(users.id, papers.studentId))
    .where(
      and(
        eq(papers.centreId, user.centreId),
        gte(papers.startsAt, fromDhaka(date, "00:00")),
        lt(papers.startsAt, fromDhaka(addDays(date, 1), "00:00")),
      ),
    )
    .orderBy(asc(papers.startsAt), asc(papers.room), asc(papers.id));
  const all = await loadNominations(db, rows.map(({ paper }) => paper.id));
  const due = new Map(rows.map(({ paper }) => [paper.id, dueScribe(all.filter((row) => row.paperId === paper.id))]));
  const active = [...due.values()].filter((row) => row !== undefined);
  const names = active.length
    ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, active.map((row) => row.scribeId)))
    : [];
  const arrived = active.length ? await db.select().from(arrivals).where(inArray(arrivals.nominationId, active.map((row) => row.id))) : [];

  const urgency = ({ scribe }: RosterEntry) => (!scribe ? 0 : scribe.approved && scribe.confirmed ? 2 : 1);
  return rows
    .map(({ paper, studentName }): RosterEntry => {
      const scribe = due.get(paper.id);
      const arrival = arrived.find((row) => row.nominationId === scribe?.id);
      return {
        paperId: paper.id,
        subject: paper.subject,
        room: paper.room,
        startsAt: paper.startsAt,
        studentName,
        status: paperStatus(all.filter((row) => row.paperId === paper.id)),
        scribe: scribe
          ? {
              nominationId: scribe.id,
              name: names.find(({ id }) => id === scribe.scribeId)?.name ?? "",
              standby: scribe.kind === "STANDBY",
              confirmed: scribe.checkState === "CONFIRMED",
              approved: scribe.approval === "APPROVED",
            }
          : null,
        arrival: arrival ? { arrivedAt: arrival.arrivedAt, idChecked: arrival.idChecked } : null,
      };
    })
    .sort((a, b) => urgency(a) - urgency(b));
}

export type ArrivalResult = { ok: true } | { ok: false; error: "NOT_FOUND" | "BAD_TIME" | "NOT_ALLOWED" };

/** Only for the approved scribe who is due, on or after the exam day. Saving again corrects the record. */
export async function recordArrival(
  db: Db,
  user: SessionUser,
  nominationId: string,
  input: { time: string; idChecked: boolean },
  now: Date,
): Promise<ArrivalResult> {
  if (user.role !== "COORDINATOR" || !user.centreId || !isId(nominationId)) return { ok: false, error: "NOT_FOUND" };
  const centreId = user.centreId;
  return db.transaction(async (tx): Promise<ArrivalResult> => {
    const [target] = await tx.select({ paperId: nominations.paperId }).from(nominations).where(eq(nominations.id, nominationId));
    if (!target) return { ok: false, error: "NOT_FOUND" };
    const [paper] = await tx.select().from(papers).where(and(eq(papers.id, target.paperId), eq(papers.centreId, centreId))).for("update");
    if (!paper) return { ok: false, error: "NOT_FOUND" };

    const scribe = dueScribe(await loadNominations(tx, [paper.id]));
    const examDate = dhakaDate(paper.startsAt);
    if (scribe?.id !== nominationId || scribe.approval !== "APPROVED" || examDate > dhakaDate(now)) return { ok: false, error: "NOT_ALLOWED" };
    if (!TimeInput.safeParse(input.time).success) return { ok: false, error: "BAD_TIME" };

    const arrival = { coordinatorId: user.id, idChecked: input.idChecked, arrivedAt: fromDhaka(examDate, input.time) };
    await tx.insert(arrivals).values({ nominationId, ...arrival }).onConflictDoUpdate({ target: arrivals.nominationId, set: arrival });
    const [person] = await tx.select({ name: users.name }).from(users).where(eq(users.id, scribe.scribeId));
    await record(tx, user, paper.id, "scribeArrived", { scribe: person!.name });
    return { ok: true };
  });
}
