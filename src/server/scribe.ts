import { and, asc, count, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { busyBlocks, centres, nominations, papers, users } from "@/db/schema";
import { fromDhaka } from "@/domain/time";
import { type Interval, attendanceWindow, findClashes } from "@/domain/window";
import { notice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { closeCase, openCaseIfAlone } from "./urgent";
import { closeChecks, openCheck } from "./checks";
import { type Commitment, loadCommitments } from "./commitments";
import { isId } from "./ids";
import { coordinatorsOf, notify } from "./notify";
import { type NominationWithCheck, loadNominations } from "./paper-status";
import { DateInput, TimeInput, studentPaperPath } from "./papers";
import { getSettings } from "./settings";

export type Invitation = Pick<NominationWithCheck, "id" | "kind" | "response" | "approval" | "reason" | "activatedAt" | "checkId" | "checkState"> & {
  subject: string;
  studentName: string;
  centre: string;
  window: Interval;
  /** The scribe's own commitments, so naming them here is fine. */
  clashes: Commitment[];
};
export type InvitationBoard = { toAnswer: Invitation[]; accepted: Invitation[]; history: Invitation[] };

export async function getInvitations(db: Db, user: SessionUser): Promise<InvitationBoard> {
  if (user.role !== "SCRIBE") return { toAnswer: [], accepted: [], history: [] };
  const { reportingMinutes } = await getSettings(db);
  const commitments = await loadCommitments(db, [user.id], reportingMinutes);
  const rows = await db
    .select({ nomination: nominations, paper: papers, studentName: users.name, centreName: centres.name, city: centres.city })
    .from(nominations)
    .innerJoin(papers, eq(papers.id, nominations.paperId))
    .innerJoin(users, eq(users.id, papers.studentId))
    .innerJoin(centres, eq(centres.id, papers.centreId))
    .where(eq(nominations.scribeId, user.id))
    .orderBy(asc(papers.startsAt), asc(nominations.createdAt));

  const withChecks = new Map((await loadNominations(db, [...new Set(rows.map(({ paper }) => paper.id))])).map((row) => [row.id, row]));

  const all = rows.map(({ nomination, paper, studentName, centreName, city }): Invitation => {
    const window = attendanceWindow(paper, reportingMinutes);
    const { id, kind, response, approval, reason, activatedAt } = nomination;
    return {
      id, kind, response, approval, reason, activatedAt, studentName, window,
      checkId: withChecks.get(id)?.checkId ?? null,
      checkState: withChecks.get(id)?.checkState ?? null,
      subject: paper.subject,
      centre: `${centreName}, ${city}`,
      clashes: findClashes(window, commitments.filter((item) => item.paperId !== paper.id)),
    };
  });
  const rejected = (item: Invitation) => item.approval === "REJECTED";
  return {
    toAnswer: all.filter((item) => item.response === "INVITED" && !rejected(item)),
    accepted: all.filter((item) => item.response === "ACCEPTED" && !rejected(item)),
    history: all.filter((item) => item.response === "DECLINED" || item.response === "WITHDRAWN" || rejected(item)),
  };
}

export type ReplyResult = { ok: true } | { ok: false; error: "NOT_FOUND" | "ALREADY_ANSWERED" };

/** Accepting also opens the two-sided check, in the same transaction. */
export async function replyToInvitation(
  db: Db,
  user: SessionUser,
  nominationId: string,
  reply: "ACCEPTED" | "DECLINED",
): Promise<ReplyResult> {
  if (user.role !== "SCRIBE" || !isId(nominationId)) return { ok: false, error: "NOT_FOUND" };
  const own = and(eq(nominations.id, nominationId), eq(nominations.scribeId, user.id));

  return db.transaction(async (tx): Promise<ReplyResult> => {
    const [target] = await tx.select({ paperId: nominations.paperId }).from(nominations).where(own);
    if (!target) return { ok: false, error: "NOT_FOUND" };
    // Always the paper first, then the nomination, so this cannot deadlock with an edit of the paper.
    const [paper] = await tx.select().from(papers).where(eq(papers.id, target.paperId)).for("update");
    const [nomination] = await tx.select().from(nominations).where(own).for("update");
    if (!paper || !nomination) return { ok: false, error: "NOT_FOUND" };
    if (nomination.response !== "INVITED" || nomination.approval === "REJECTED") {
      return { ok: false, error: "ALREADY_ANSWERED" };
    }

    await tx.update(nominations).set({ response: reply }).where(eq(nominations.id, nominationId));
    if (reply === "ACCEPTED") {
      await openCheck(tx, nominationId);
      await closeCase(tx, paper.id);
    } else await openCaseIfAlone(tx, paper, new Date());
    const event = reply === "ACCEPTED" ? "accepted" : "declined";
    await record(tx, user, paper.id, event);
    await notify(tx, [
      {
        userId: paper.studentId,
        link: studentPaperPath(paper.id),
        text: notice(`${event}.${nomination.kind}`, { name: user.name, subject: paper.subject }),
      },
    ]);
    return { ok: true };
  });
}

/** The scribe cannot come to one paper. Their other papers do not change. */
export async function reportAbsence(db: Db, user: SessionUser, nominationId: string): Promise<ReplyResult> {
  if (user.role !== "SCRIBE" || !isId(nominationId)) return { ok: false, error: "NOT_FOUND" };
  const own = and(eq(nominations.id, nominationId), eq(nominations.scribeId, user.id));

  return db.transaction(async (tx): Promise<ReplyResult> => {
    const [target] = await tx.select({ paperId: nominations.paperId }).from(nominations).where(own);
    if (!target) return { ok: false, error: "NOT_FOUND" };
    const [paper] = await tx.select().from(papers).where(eq(papers.id, target.paperId)).for("update");
    const [nomination] = await tx.select().from(nominations).where(own).for("update");
    if (!paper || !nomination) return { ok: false, error: "NOT_FOUND" };
    if (nomination.response !== "ACCEPTED" || nomination.approval === "REJECTED") return { ok: false, error: "ALREADY_ANSWERED" };

    await tx.update(nominations).set({ response: "WITHDRAWN" }).where(eq(nominations.id, nominationId));
    await closeChecks(tx, nominationId);
    await record(tx, user, paper.id, "withdrew");
    await openCaseIfAlone(tx, paper, new Date());

    const student = { userId: paper.studentId, link: studentPaperPath(paper.id) };
    const absent = notice(`absent.${nomination.kind}`, { name: user.name, subject: paper.subject });
    const wasActive = nomination.kind === "MAIN" || nomination.activatedAt !== null;
    await notify(tx, [
      { ...student, text: absent },
      ...(wasActive ? [{ ...student, text: notice("standbyNeeded", { subject: paper.subject }) }] : []),
      ...(await coordinatorsOf(tx, paper.centreId)).map((userId) => ({ userId, link: "/coordinator", text: absent })),
    ]);
    return { ok: true };
  });
}

export const BusyInput = z.object({
  label: z.string().trim().min(1).max(100),
  date: DateInput,
  start: TimeInput,
  end: TimeInput,
});
export type BusyField = keyof z.infer<typeof BusyInput>;
export type BusyErrors = Partial<Record<BusyField, "INVALID" | "END_BEFORE_START">>;
/** Far more than anyone needs, but it stops one account from filling the database. */
export const MAX_BUSY_BLOCKS = 200;
export type BusyResult = { ok: true } | { ok: false; error: "NOT_FOUND" }
  | { ok: false; error: "TOO_MANY" } | { ok: false; error: "INVALID"; fields: BusyErrors };

export async function listBusyBlocks(db: Db, user: SessionUser) {
  return db.select().from(busyBlocks).where(eq(busyBlocks.scribeId, user.id)).orderBy(asc(busyBlocks.startsAt), asc(busyBlocks.id));
}

export async function addBusyBlock(db: Db, user: SessionUser, input: unknown): Promise<BusyResult> {
  if (user.role !== "SCRIBE") return { ok: false, error: "NOT_FOUND" };
  const fields: BusyErrors = {};
  const parsed = BusyInput.safeParse(input);
  if (!parsed.success) for (const issue of parsed.error.issues) fields[issue.path[0] as BusyField] = "INVALID";
  const times = BusyInput.pick({ start: true, end: true }).safeParse(input);
  if (times.success && times.data.end <= times.data.start) fields.end = "END_BEFORE_START";
  if (!parsed.success || Object.keys(fields).length > 0) return { ok: false, error: "INVALID", fields };

  const [own] = await db.select({ total: count() }).from(busyBlocks).where(eq(busyBlocks.scribeId, user.id));
  if ((own?.total ?? 0) >= MAX_BUSY_BLOCKS) return { ok: false, error: "TOO_MANY" };

  const { label, date, start, end } = parsed.data;
  await db.insert(busyBlocks).values({ scribeId: user.id, label, startsAt: fromDhaka(date, start), endsAt: fromDhaka(date, end) });
  return { ok: true };
}

export async function removeBusyBlock(db: Db, user: SessionUser, id: string): Promise<boolean> {
  if (user.role !== "SCRIBE" || !isId(id)) return false;
  const removed = await db
    .delete(busyBlocks)
    .where(and(eq(busyBlocks.id, id), eq(busyBlocks.scribeId, user.id)))
    .returning({ id: busyBlocks.id });
  return removed.length > 0;
}
