import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { centres, checkAnswers, checks, confirmations, nominations, papers, users } from "@/db/schema";
import {
  type Answers, type CheckField, type Difference, type PaperFacts, type PlanCheck, type Side,
  compareAnswers, confirmPlan, editableFields, submitAnswers,
} from "@/domain/check";
import { dhakaDate, dhakaTime } from "@/domain/time";
import { notice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { isId } from "./ids";
import { notify } from "./notify";
import { DateInput, TimeInput } from "./papers";

export const checkPath = (id: string) => `/check/${id}`;

/** What one side may see. The other side's answers are never in here, only whether they have sent them. */
export type CheckView = {
  id: string;
  side: Side;
  state: PlanCheck["state"];
  subject: string;
  paperId: string;
  otherName: string;
  mine: Partial<Answers>;
  editable: CheckField[];
  reopened: CheckField[];
  /** Why each item reopened. Empty once either side has answered again, because it could hint at their new answer. */
  differences: Difference[];
  sent: { me: boolean; other: boolean };
  confirmed: { me: boolean; other: boolean };
  /** When each side confirmed, for the saved agreement. */
  confirmedAt: { me: Date | null; other: Date | null };
  /** The newer version, when this one was closed because the plan changed. */
  currentId: string | null;
};
export type CentreChoice = { id: string; label: string; meetingPoints: { id: string; name: string }[] };

type Row = { check: typeof checks.$inferSelect; nomination: typeof nominations.$inferSelect; paper: typeof papers.$inferSelect; side: Side };

/** The check, only for the student and the scribe it belongs to. */
async function findOwn(db: Db, user: SessionUser, id: string): Promise<Row | null> {
  if (!isId(id)) return null;
  const [row] = await db
    .select({ check: checks, nomination: nominations, paper: papers })
    .from(checks)
    .innerJoin(nominations, eq(nominations.id, checks.nominationId))
    .innerJoin(papers, eq(papers.id, nominations.paperId))
    .where(eq(checks.id, id));
  if (row && user.role === "STUDENT" && row.paper.studentId === user.id) return { ...row, side: "STUDENT" };
  if (row && user.role === "SCRIBE" && row.nomination.scribeId === user.id) return { ...row, side: "SCRIBE" };
  return null;
}

async function loadPlan(db: Db, check: Row["check"]): Promise<PlanCheck> {
  const answers = await db.select().from(checkAnswers).where(eq(checkAnswers.checkId, check.id));
  const confirmed = await db.select().from(confirmations).where(eq(confirmations.checkId, check.id));
  const of = (side: Side) => Object.fromEntries(answers.filter((a) => a.side === side).map((a) => [a.field, a.value])) as Partial<Answers>;
  return {
    state: check.state,
    reopened: check.reopenedFields,
    answers: { STUDENT: of("STUDENT"), SCRIBE: of("SCRIBE") },
    submitted: { STUDENT: check.studentSubmittedAt !== null, SCRIBE: check.scribeSubmittedAt !== null },
    confirmed: { STUDENT: confirmed.some((c) => c.side === "STUDENT"), SCRIBE: confirmed.some((c) => c.side === "SCRIBE") },
  };
}

const factsOf = (paper: Row["paper"]): PaperFacts => ({
  date: dhakaDate(paper.startsAt), startTime: dhakaTime(paper.startsAt), centre: paper.centreId, room: paper.room,
});

export async function getCheck(db: Db, user: SessionUser, id: string): Promise<CheckView | null> {
  const row = await findOwn(db, user, id);
  if (!row) return null;
  const { check, nomination, paper, side } = row;
  const plan = await loadPlan(db, check);
  const other: Side = side === "STUDENT" ? "SCRIBE" : "STUDENT";
  const [person] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, side === "STUDENT" ? nomination.scribeId : paper.studentId));
  const [current] =
    check.state === "CLOSED"
      ? await db.select({ id: checks.id }).from(checks).where(and(eq(checks.nominationId, nomination.id), ne(checks.state, "CLOSED")))
      : [];
  const times = new Map((await db.select().from(confirmations).where(eq(confirmations.checkId, id))).map((c) => [c.side, c.confirmedAt]));
  const fresh = plan.state === "MISMATCH" && !plan.submitted.STUDENT && !plan.submitted.SCRIBE;
  return {
    id,
    side,
    state: plan.state,
    subject: paper.subject,
    paperId: paper.id,
    otherName: person?.name ?? "",
    mine: plan.answers[side],
    editable: editableFields(plan, side),
    reopened: plan.reopened,
    differences: fresh ? compareAnswers(plan.answers.STUDENT as Answers, plan.answers.SCRIBE as Answers, factsOf(paper)) : [],
    sent: { me: plan.submitted[side], other: plan.submitted[other] },
    confirmed: { me: plan.confirmed[side], other: plan.confirmed[other] },
    confirmedAt: { me: times.get(side) ?? null, other: times.get(other) ?? null },
    currentId: current?.id ?? null,
  };
}

/** Every centre, so the list itself gives nothing away about the saved paper. */
export async function listCentreChoices(db: Db): Promise<CentreChoice[]> {
  const rows = await db.select().from(centres).orderBy(asc(centres.name));
  return rows.map(({ id, name, city, meetingPoints }) => ({ id, label: `${name}, ${city}`, meetingPoints }));
}

export type AnswerErrors = CheckField[];
export type SendResult =
  | { ok: true; outcome: "WAITING" | "MISMATCH" | "MATCHED" }
  | { ok: false; error: "NOT_FOUND" | "CLOSED" | "NOT_OPEN" }
  | { ok: false; error: "INVALID"; fields: AnswerErrors };

/** Locks the paper, then the check, in the same order as every other change, and reads the check again. */
async function lockOwn(tx: Db, user: SessionUser, id: string): Promise<Row | null> {
  const found = await findOwn(tx, user, id);
  if (!found) return null;
  await tx.select({ id: papers.id }).from(papers).where(eq(papers.id, found.paper.id)).for("update");
  await tx.select({ id: checks.id }).from(checks).where(eq(checks.id, id)).for("update");
  return findOwn(tx, user, id);
}

function invalidFields(open: CheckField[], given: Partial<Answers>, mine: Partial<Answers>, choices: CentreChoice[]): AnswerErrors {
  const centre = choices.find(({ id }) => id === (open.includes("centre") ? given.centre : mine.centre));
  const valid: Record<CheckField, boolean> = {
    date: DateInput.safeParse(given.date).success,
    startTime: TimeInput.safeParse(given.startTime).success,
    centre: centre !== undefined,
    room: z.string().trim().min(1).max(50).safeParse(given.room).success,
    meetingPoint: centre?.meetingPoints.some(({ id }) => id === given.meetingPoint) ?? false,
  };
  return open.filter((field) => !valid[field]);
}

export async function sendAnswers(db: Db, user: SessionUser, id: string, given: Partial<Answers>, now: Date): Promise<SendResult> {
  return db.transaction(async (tx): Promise<SendResult> => {
    const row = await lockOwn(tx, user, id);
    if (!row) return { ok: false, error: "NOT_FOUND" };
    const { check, nomination, paper, side } = row;
    const plan = await loadPlan(tx, check);
    if (plan.state === "CLOSED") return { ok: false, error: "CLOSED" };
    const open = editableFields(plan, side);
    if (open.length === 0) return { ok: false, error: "NOT_OPEN" };
    const fields = invalidFields(open, given, plan.answers[side], await listCentreChoices(tx));
    if (fields.length > 0) return { ok: false, error: "INVALID", fields };

    const result = submitAnswers(plan, side, given, factsOf(paper));
    if (!result.ok) return { ok: false, error: "NOT_OPEN" };
    const next = result.check;
    if (next === plan) return { ok: true, outcome: "MATCHED" }; // Nothing was changed, so confirmations stay.

    await tx
      .update(checks)
      .set({
        state: next.state,
        reopenedFields: next.reopened,
        studentSubmittedAt: next.submitted.STUDENT ? (side === "STUDENT" ? now : check.studentSubmittedAt) : null,
        scribeSubmittedAt: next.submitted.SCRIBE ? (side === "SCRIBE" ? now : check.scribeSubmittedAt) : null,
      })
      .where(eq(checks.id, id));
    for (const field of open) {
      const value = next.answers[side][field]!;
      await tx
        .insert(checkAnswers)
        .values({ checkId: id, side, field, value, submittedAt: now })
        .onConflictDoUpdate({ target: [checkAnswers.checkId, checkAnswers.side, checkAnswers.field], set: { value, submittedAt: now } });
    }

    const compared = next.state === "MATCHED" || (!next.submitted.STUDENT && !next.submitted.SCRIBE);
    const messages: ("confirmationsCleared" | "mismatch")[] = [];
    if (result.confirmationsCleared) {
      await tx.delete(confirmations).where(eq(confirmations.checkId, id));
      await record(tx, user, paper.id, "cleared");
      messages.push("confirmationsCleared");
    }
    if (compared && next.state === "MISMATCH") messages.push("mismatch");
    if (compared) await record(tx, user, paper.id, next.state === "MATCHED" ? "matched" : "mismatch");
    await notify(
      tx,
      messages.flatMap((message) =>
        [paper.studentId, nomination.scribeId].map((userId) => ({ userId, link: checkPath(id), text: notice(message, { subject: paper.subject }) })),
      ),
    );
    return { ok: true, outcome: !compared ? "WAITING" : next.state === "MATCHED" ? "MATCHED" : "MISMATCH" };
  });
}

export type ConfirmResult = { ok: true; both: boolean } | { ok: false; error: "NOT_FOUND" | "NOT_MATCHED" };

export async function confirmCheck(db: Db, user: SessionUser, id: string, now: Date): Promise<ConfirmResult> {
  return db.transaction(async (tx): Promise<ConfirmResult> => {
    const row = await lockOwn(tx, user, id);
    if (!row) return { ok: false, error: "NOT_FOUND" };
    const plan = await loadPlan(tx, row.check);
    const result = confirmPlan(plan, row.side);
    if (!result.ok) return { ok: false, error: "NOT_MATCHED" };
    await tx.insert(confirmations).values({ checkId: id, side: row.side, confirmedAt: now }).onConflictDoNothing();
    await tx.update(checks).set({ state: result.check.state }).where(eq(checks.id, id));
    if (!plan.confirmed[row.side]) await record(tx, user, row.paper.id, "confirmed");
    return { ok: true, both: result.check.state === "CONFIRMED" };
  });
}
