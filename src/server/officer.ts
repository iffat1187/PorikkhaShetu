import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { centres, nominations, papers, studentProfiles, users } from "@/db/schema";
import { type Interval, attendanceWindow } from "@/domain/window";
import { notice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { openCaseIfAlone } from "./urgent";
import { closeChecks } from "./checks";
import { type Flags, getFlags } from "./flags";
import { isId } from "./ids";
import { notify } from "./notify";
import { studentPaperPath } from "./papers";
import { getSettings } from "./settings";

export type PendingNomination = Pick<typeof nominations.$inferSelect, "id" | "kind" | "response"> & {
  subject: string;
  scribeName: string;
  studentName: string;
  level: (typeof studentProfiles.$inferSelect)["level"] | null;
  centre: string;
  window: Interval;
  flags: Flags;
};

const LIVE = ["INVITED", "ACCEPTED"] as const;
export const isFlagged = ({ classFlag, clash }: Flags) => clash || classFlag === "ABOVE_LIMIT";

/** Nominations waiting for a decision. Those with a warning come first, then the soonest exam. */
export async function listPending(db: Db, user: SessionUser): Promise<PendingNomination[]> {
  if (user.role !== "OFFICER") return [];
  const { reportingMinutes } = await getSettings(db);
  const rows = await db
    .select({ nomination: nominations, paper: papers, scribeName: users.name, level: studentProfiles.level, centreName: centres.name, city: centres.city })
    .from(nominations)
    .innerJoin(papers, eq(papers.id, nominations.paperId))
    .innerJoin(users, eq(users.id, nominations.scribeId))
    .innerJoin(centres, eq(centres.id, papers.centreId))
    .leftJoin(studentProfiles, eq(studentProfiles.userId, papers.studentId))
    .where(and(eq(nominations.approval, "PENDING"), inArray(nominations.response, [...LIVE])))
    .orderBy(asc(papers.startsAt), asc(nominations.kind), asc(nominations.id));
  const students = new Map((await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "STUDENT"))).map((s) => [s.id, s.name]));
  const flags = await getFlags(db, rows.map(({ nomination }) => ({ paperId: nomination.paperId, scribeId: nomination.scribeId })));

  return rows
    .map(({ nomination, paper, scribeName, level, centreName, city }, index): PendingNomination => ({
      id: nomination.id,
      kind: nomination.kind,
      response: nomination.response,
      subject: paper.subject,
      scribeName,
      studentName: students.get(paper.studentId) ?? "",
      level,
      centre: `${centreName}, ${city}`,
      window: attendanceWindow(paper, reportingMinutes),
      flags: flags[index]!,
    }))
    .sort((a, b) => Number(isFlagged(b.flags)) - Number(isFlagged(a.flags)));
}

const Decision = z.object({ decision: z.enum(["APPROVED", "REJECTED"]), reason: z.string().trim().min(1).max(300) });
export type DecideResult = { ok: true; decision: "APPROVED" | "REJECTED" } | { ok: false; error: "NOT_FOUND" | "NO_REASON" | "ALREADY_DECIDED" };

/** Flags are advice, so they are not looked at here: the officer decides, and always says why. */
export async function decide(db: Db, user: SessionUser, nominationId: string, input: unknown, now: Date): Promise<DecideResult> {
  if (user.role !== "OFFICER" || !isId(nominationId)) return { ok: false, error: "NOT_FOUND" };
  const parsed = Decision.safeParse(input);
  if (!parsed.success) return { ok: false, error: "NO_REASON" };
  const { decision, reason } = parsed.data;

  return db.transaction(async (tx): Promise<DecideResult> => {
    const [target] = await tx.select({ paperId: nominations.paperId }).from(nominations).where(eq(nominations.id, nominationId));
    if (!target) return { ok: false, error: "NOT_FOUND" };
    const [paper] = await tx.select().from(papers).where(eq(papers.id, target.paperId)).for("update");
    const [nomination] = await tx.select().from(nominations).where(eq(nominations.id, nominationId)).for("update");
    if (!paper || !nomination) return { ok: false, error: "NOT_FOUND" };
    if (nomination.approval !== "PENDING" || (nomination.response !== "INVITED" && nomination.response !== "ACCEPTED")) {
      return { ok: false, error: "ALREADY_DECIDED" };
    }

    await tx
      .update(nominations)
      .set({ approval: decision, reason, decidedById: user.id, decidedAt: now })
      .where(eq(nominations.id, nominationId));
    if (decision === "REJECTED") {
      await closeChecks(tx, nominationId);
      await openCaseIfAlone(tx, paper, now);
    }

    const [scribe] = await tx.select({ name: users.name }).from(users).where(eq(users.id, nomination.scribeId));
    await record(tx, user, paper.id, decision === "APPROVED" ? "approved" : "rejected", { scribe: scribe!.name, reason });
    await notify(tx, [
      { userId: paper.studentId, link: studentPaperPath(paper.id), text: notice(`decided.${decision}.student`, { name: scribe!.name, subject: paper.subject }) },
      { userId: nomination.scribeId, link: "/scribe", text: notice(`decided.${decision}.scribe`, { subject: paper.subject }) },
    ]);
    return { ok: true, decision };
  });
}
