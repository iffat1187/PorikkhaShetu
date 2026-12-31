import { and, asc, count, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { centres, nominations, notifications, papers, roomChecks } from "@/db/schema";
import { asciiDigits } from "@/domain/digits";
import { dhakaDate, dhakaTime, fromDhaka } from "@/domain/time";
import { attendanceWindow, overlaps } from "@/domain/window";
import { notice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { restartChecks } from "./checks";
import { isId } from "./ids";
import { notify } from "./notify";

export type Paper = typeof papers.$inferSelect;
export type PaperWithCentre = Paper & { centre: { id: string; name: string; city: string; office: string } };

export { paperPathForStudent as studentPaperPath } from "./paths";
import { paperPathForStudent as studentPaperPath } from "./paths";

/** A real calendar date, so 31 February is refused. */
export const DateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const moment = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(moment.getTime()) && moment.toISOString().slice(0, 10) === value;
});
export const TimeInput = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const PaperInput = z.object({
  subject: z.string().trim().min(1).max(100),
  date: DateInput,
  start: TimeInput,
  end: TimeInput,
  centreId: z.uuid(),
  room: z.string().trim().min(1).max(50),
  extraMinutes: z.string().transform(asciiDigits).pipe(z.string().trim().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(0).max(180))),
});
export type PaperField = keyof z.infer<typeof PaperInput>;
export type PaperErrors = Partial<Record<PaperField, "INVALID" | "END_BEFORE_START">>;
/** Far more than anyone needs, but it stops one account from filling the database. */
export const MAX_PAPERS = 50;

export type SaveResult =
  | { ok: true; id: string; restarted: number }
  | { ok: false; error: "NOT_FOUND" }
  | { ok: false; error: "TOO_MANY" }
  | { ok: false; error: "INVALID"; fields: PaperErrors };

type PaperValues = Omit<typeof papers.$inferInsert, "id" | "studentId">;

/** Checks every field at once, so the student sees all the problems together. */
async function readPaper(db: Db, input: unknown): Promise<{ values: PaperValues } | { fields: PaperErrors }> {
  const fields: PaperErrors = {};
  const parsed = PaperInput.safeParse(input);
  if (!parsed.success) for (const issue of parsed.error.issues) fields[issue.path[0] as PaperField] = "INVALID";

  // Both times may be valid on their own while the order is wrong, even when another field has an error.
  const times = PaperInput.pick({ start: true, end: true }).safeParse(input);
  if (times.success && times.data.end <= times.data.start) fields.end = "END_BEFORE_START";

  if (parsed.success) {
    const [centre] = await db.select({ id: centres.id }).from(centres).where(eq(centres.id, parsed.data.centreId));
    if (!centre) fields.centreId = "INVALID";
  }
  if (!parsed.success || Object.keys(fields).length > 0) return { fields };

  const { subject, date, start, end, centreId, room, extraMinutes } = parsed.data;
  return { values: { subject, startsAt: fromDhaka(date, start), endsAt: fromDhaka(date, end), centreId, room, extraMinutes } };
}

const ownPaper = (user: SessionUser, id: string) => and(eq(papers.id, id), eq(papers.studentId, user.id));

export async function listCentres(db: Db) {
  return db.select({ id: centres.id, name: centres.name, city: centres.city }).from(centres).orderBy(asc(centres.name));
}

export async function listPapers(db: Db, user: SessionUser): Promise<PaperWithCentre[]> {
  if (user.role !== "STUDENT") return [];
  const rows = await db
    .select({ paper: papers, centre: { id: centres.id, name: centres.name, city: centres.city, office: centres.office } })
    .from(papers)
    .innerJoin(centres, eq(centres.id, papers.centreId))
    .where(eq(papers.studentId, user.id))
    .orderBy(asc(papers.startsAt), asc(papers.id));
  return rows.map(({ paper, centre }) => ({ ...paper, centre }));
}

/** Null when the paper does not exist or belongs to someone else. The caller shows "not found" for both. */
export async function getPaper(db: Db, user: SessionUser, id: string): Promise<PaperWithCentre | null> {
  if (user.role !== "STUDENT" || !isId(id)) return null;
  const [row] = await db
    .select({ paper: papers, centre: { id: centres.id, name: centres.name, city: centres.city, office: centres.office } })
    .from(papers)
    .innerJoin(centres, eq(centres.id, papers.centreId))
    .where(ownPaper(user, id));
  return row ? { ...row.paper, centre: row.centre } : null;
}

/** The other papers whose attendance windows overlap this one. */
export function overlappingPapers<T extends Paper>(paper: Paper, all: T[], reportingMinutes: number): T[] {
  const window = attendanceWindow(paper, reportingMinutes);
  return all.filter((other) => other.id !== paper.id && overlaps(window, attendanceWindow(other, reportingMinutes)));
}

export async function createPaper(db: Db, user: SessionUser, input: unknown): Promise<SaveResult> {
  if (user.role !== "STUDENT") return { ok: false, error: "NOT_FOUND" };
  const read = await readPaper(db, input);
  if ("fields" in read) return { ok: false, error: "INVALID", fields: read.fields };
  const [own] = await db.select({ total: count() }).from(papers).where(eq(papers.studentId, user.id));
  if ((own?.total ?? 0) >= MAX_PAPERS) return { ok: false, error: "TOO_MANY" };
  return db.transaction(async (tx) => {
    const [created] = await tx.insert(papers).values({ ...read.values, studentId: user.id }).returning({ id: papers.id });
    await record(tx, user, created!.id, "paperAdded");
    return { ok: true, id: created!.id, restarted: 0 };
  });
}

/** Scribes who are still invited or accepted, and not rejected. */
async function liveScribeIds(tx: Db, paperId: string): Promise<string[]> {
  const rows = await tx
    .select({ scribeId: nominations.scribeId })
    .from(nominations)
    .where(
      and(
        eq(nominations.paperId, paperId),
        inArray(nominations.response, ["INVITED", "ACCEPTED"]),
        ne(nominations.approval, "REJECTED"),
      ),
    );
  return rows.map(({ scribeId }) => scribeId);
}

/** A new date, time, centre or room changes the plan, so each check on the paper starts again. */
export async function updatePaper(db: Db, user: SessionUser, id: string, input: unknown): Promise<SaveResult> {
  if (!(await getPaper(db, user, id))) return { ok: false, error: "NOT_FOUND" };
  const read = await readPaper(db, input);
  if ("fields" in read) return { ok: false, error: "INVALID", fields: read.fields };
  const { values } = read;

  return db.transaction(async (tx): Promise<SaveResult> => {
    const [before] = await tx.select().from(papers).where(ownPaper(user, id)).for("update");
    if (!before) return { ok: false, error: "NOT_FOUND" };
    await tx.update(papers).set(values).where(eq(papers.id, id));

    const planChanged =
      before.startsAt.getTime() !== values.startsAt.getTime() ||
      before.endsAt.getTime() !== values.endsAt.getTime() ||
      before.centreId !== values.centreId ||
      before.room !== values.room;
    // The officer approved this scribe for the old time and centre, so the decision is asked for again.
    if (
      before.startsAt.getTime() !== values.startsAt.getTime() ||
      before.endsAt.getTime() !== values.endsAt.getTime() ||
      before.extraMinutes !== values.extraMinutes ||
      before.centreId !== values.centreId
    ) {
      await tx.delete(roomChecks).where(eq(roomChecks.paperId, id));
      await tx
        .update(nominations)
        .set({ approval: "PENDING", reason: null, decidedById: null, decidedAt: null })
        .where(and(eq(nominations.paperId, id), eq(nominations.approval, "APPROVED"), inArray(nominations.response, ["INVITED", "ACCEPTED"])));
    }
    if (planChanged || before.extraMinutes !== values.extraMinutes) await record(tx, user, id, "paperChanged");
    if (before.room !== values.room) await tx.delete(roomChecks).where(eq(roomChecks.paperId, id));
    if (!planChanged) return { ok: true, id, restarted: 0 };

    const restarted = await restartChecks(tx, id);
    const scribes = (await liveScribeIds(tx, id)).map((userId) => ({
      userId, link: "/scribe", text: notice("paperChangedScribe", { subject: values.subject }),
    }));
    const student = {
      userId: user.id, link: studentPaperPath(id), text: notice("paperChangedStudent", { subject: values.subject }),
    };
    await notify(tx, restarted > 0 ? [student, ...scribes] : scribes);
    return { ok: true, id, restarted };
  });
}

/** Removes the paper with its nominations and checks, and tells the scribes. */
export async function deletePaper(db: Db, user: SessionUser, id: string): Promise<boolean> {
  if (user.role !== "STUDENT" || !isId(id)) return false;
  return db.transaction(async (tx) => {
    const [paper] = await tx.select().from(papers).where(ownPaper(user, id)).for("update");
    if (!paper) return false;
    const text = notice("paperDeleted", { subject: paper.subject });
    await notify(tx, (await liveScribeIds(tx, id)).map((userId) => ({ userId, link: "/scribe", text })));
    // Older notices would otherwise lead to a page that no longer exists.
    await tx.update(notifications).set({ link: null }).where(eq(notifications.link, studentPaperPath(id)));
    await tx.delete(papers).where(eq(papers.id, id));
    return true;
  });
}

/** Turns a saved paper back into form values. */
export function paperToForm(paper: Paper): Record<PaperField, string> {
  return {
    subject: paper.subject,
    date: dhakaDate(paper.startsAt),
    start: dhakaTime(paper.startsAt),
    end: dhakaTime(paper.endsAt),
    centreId: paper.centreId,
    room: paper.room,
    extraMinutes: String(paper.extraMinutes),
  };
}

/** The student tells us they reached the centre, and whom to tell. Only from the day of the exam. */
export async function reportStudentArrival(db: Db, user: SessionUser, id: string, contact: string, now: Date): Promise<"OK" | "NOT_FOUND" | "NO_CONTACT" | "TOO_EARLY"> {
  if (user.role !== "STUDENT" || !isId(id)) return "NOT_FOUND";
  const name = z.string().trim().min(1).max(60).safeParse(contact);
  return db.transaction(async (tx) => {
    const [paper] = await tx.select().from(papers).where(ownPaper(user, id)).for("update");
    if (!paper) return "NOT_FOUND";
    if (dhakaDate(paper.startsAt) > dhakaDate(now)) return "TOO_EARLY";
    if (!name.success) return "NO_CONTACT";
    if (paper.studentArrivedAt) return "OK";
    await tx.update(papers).set({ studentArrivedAt: now, familyContact: name.data }).where(eq(papers.id, id));
    await record(tx, user, id, "studentArrived");
    return "OK";
  });
}
