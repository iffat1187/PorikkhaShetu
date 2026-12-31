import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { papers, roomChecks, users } from "@/db/schema";
import { asciiDigits } from "@/domain/digits";
import { ROOM_FIELDS, type RoomAnswers, type RoomField, roomDifferences } from "@/domain/room-check";
import { dhakaTime } from "@/domain/time";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { isId } from "./ids";
import { TimeInput } from "./papers";

type Side = "student" | "supervisor";
export type RoomView = {
  side: Side;
  subject: string;
  studentName: string;
  /** What this person must answer now. */
  open: RoomField[];
  /** True after a comparison found a difference. */
  differed: boolean;
  sent: { me: boolean; other: boolean };
  /** The agreed answers, only once both sides gave them. */
  agreed: RoomAnswers | null;
};

const factsOf = (paper: typeof papers.$inferSelect): RoomAnswers => ({
  room: paper.room, startTime: dhakaTime(paper.startsAt), extraMinutes: String(paper.extraMinutes),
});

/** The student's own paper, or a paper at the coordinator's own centre. The coordinator acts as room supervisor. */
async function findPaper(db: Db, user: SessionUser, paperId: string) {
  if (!isId(paperId)) return null;
  const [paper] = await db.select().from(papers).where(eq(papers.id, paperId));
  if (paper && user.role === "STUDENT" && paper.studentId === user.id) return { paper, side: "student" as Side };
  if (paper && user.role === "COORDINATOR" && paper.centreId === user.centreId) return { paper, side: "supervisor" as Side };
  return null;
}

export async function getRoomCheck(db: Db, user: SessionUser, paperId: string): Promise<RoomView | null> {
  const found = await findPaper(db, user, paperId);
  if (!found) return null;
  const { paper, side } = found;
  const [row] = await db.select().from(roomChecks).where(eq(roomChecks.paperId, paperId));
  const [student] = await db.select({ name: users.name }).from(users).where(eq(users.id, paper.studentId));
  return {
    side,
    subject: paper.subject,
    studentName: student?.name ?? "",
    open: row?.confirmedAt || row?.[side] ? [] : (row?.differs ?? [...ROOM_FIELDS]),
    differed: (row?.differs?.length ?? 0) > 0,
    sent: { me: Boolean(row?.[side]), other: Boolean(row?.[side === "student" ? "supervisor" : "student"]) },
    agreed: row?.confirmedAt ? factsOf(paper) : null,
  };
}

const valid: Record<RoomField, (value: string) => boolean> = {
  room: (value) => z.string().min(1).max(50).safeParse(value).success,
  startTime: (value) => TimeInput.safeParse(value).success,
  extraMinutes: (value) => /^\d{1,3}$/.test(value) && Number(value) <= 180,
};

export type RoomResult =
  | { ok: true; outcome: "WAITING" | "DIFFER" | "AGREED" }
  | { ok: false; error: "NOT_FOUND" }
  | { ok: false; error: "NOT_OPEN" }
  | { ok: false; error: "INVALID"; fields: RoomField[] };

/** Neither side sees the other's answers. When both have answered, only the items that differ open again. */
export async function sendRoomAnswers(db: Db, user: SessionUser, paperId: string, given: RoomAnswers, now: Date): Promise<RoomResult> {
  return db.transaction(async (tx): Promise<RoomResult> => {
    const allowed = await findPaper(tx, user, paperId);
    if (!allowed) return { ok: false, error: "NOT_FOUND" };
    const { side } = allowed;
    const [paper] = await tx.select().from(papers).where(eq(papers.id, paperId)).for("update");
    const [row] = await tx.select().from(roomChecks).where(eq(roomChecks.paperId, paperId));
    if (!paper || row?.confirmedAt || row?.[side]) return { ok: false, error: "NOT_OPEN" };

    const open: RoomField[] = row?.differs ?? [...ROOM_FIELDS];
    const typed = Object.fromEntries(open.map((field) => [field, asciiDigits(given[field]).trim().replace(field === "extraMinutes" ? /^0+(?=\d)/ : /^$/, "")]));
    const fields = open.filter((field) => !valid[field](typed[field] ?? ""));
    if (fields.length > 0) return { ok: false, error: "INVALID", fields };

    const other = row?.[side === "student" ? "supervisor" : "student"] ?? null;
    if (!other) {
      const values = side === "student" ? { student: typed, supervisor: null } : { supervisor: typed, student: null };
      await tx.insert(roomChecks).values({ paperId, ...values }).onConflictDoUpdate({ target: roomChecks.paperId, set: values });
      return { ok: true, outcome: "WAITING" };
    }
    // Items that are not open were agreed before, so they equal the saved paper.
    const facts = factsOf(paper);
    const differs = roomDifferences({ ...facts, ...typed }, { ...facts, ...other }, facts);
    await tx
      .update(roomChecks)
      .set(differs.length > 0 ? { student: null, supervisor: null, differs } : { [side]: typed, differs: null, confirmedAt: now })
      .where(eq(roomChecks.paperId, paperId));
    if (differs.length === 0) await record(tx, user, paperId, "roomConfirmed");
    return { ok: true, outcome: differs.length > 0 ? "DIFFER" : "AGREED" };
  });
}
