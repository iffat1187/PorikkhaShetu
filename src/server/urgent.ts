import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { nominations, papers, urgentCases, users } from "@/db/schema";
import { isLive } from "@/domain/status";
import { notice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { record } from "./history";
import { isId } from "./ids";
import { notify } from "./notify";
import { paperPathForStudent } from "./paths";

type Paper = typeof papers.$inferSelect;

/** Opens a case when a main scribe and a standby have both dropped out and nobody else is nominated. */
export async function openCaseIfAlone(tx: Db, paper: Paper, now: Date): Promise<void> {
  const rows = await tx.select().from(nominations).where(eq(nominations.paperId, paper.id));
  const gone = (kind: "MAIN" | "STANDBY") => rows.some((row) => row.kind === kind);
  if (rows.some((row) => isLive({ ...row, checkState: null })) || !gone("MAIN") || !gone("STANDBY")) return;
  const opened = await tx.insert(urgentCases).values({ paperId: paper.id, openedAt: now }).onConflictDoNothing().returning();
  if (opened.length === 0) return;
  const [student] = await tx.select({ name: users.name }).from(users).where(eq(users.id, paper.studentId));
  const officers = await tx.select({ id: users.id }).from(users).where(eq(users.role, "OFFICER"));
  const text = notice("caseOpened", { name: student!.name, subject: paper.subject });
  await notify(tx, officers.map(({ id }) => ({ userId: id, link: "/officer", text })));
}

/** A scribe has accepted, so the case is over. */
export async function closeCase(tx: Db, paperId: string): Promise<void> {
  await tx.delete(urgentCases).where(eq(urgentCases.paperId, paperId));
}

export type UrgentCase = { paperId: string; subject: string; startsAt: Date; studentName: string; officerName: string | null; nextUpdateAt: Date | null };

export async function listCases(db: Db, user: SessionUser): Promise<UrgentCase[]> {
  if (user.role !== "OFFICER") return [];
  const rows = await db
    .select({ item: urgentCases, paper: papers, studentName: users.name })
    .from(urgentCases)
    .innerJoin(papers, eq(papers.id, urgentCases.paperId))
    .innerJoin(users, eq(users.id, papers.studentId))
    .orderBy(papers.startsAt);
  const officers = new Map((await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "OFFICER"))).map((o) => [o.id, o.name]));
  return rows.map(({ item, paper, studentName }) => ({
    paperId: paper.id, subject: paper.subject, startsAt: paper.startsAt, studentName,
    officerName: item.officerId ? (officers.get(item.officerId) ?? null) : null, nextUpdateAt: item.nextUpdateAt,
  }));
}

/** For the student's own paper. The caller has already checked whose paper it is. */
export async function getCase(db: Db, paperId: string): Promise<{ officerName: string | null; nextUpdateAt: Date | null } | null> {
  const [row] = await db
    .select({ officerName: users.name, nextUpdateAt: urgentCases.nextUpdateAt })
    .from(urgentCases)
    .leftJoin(users, eq(users.id, urgentCases.officerId))
    .where(eq(urgentCases.paperId, paperId));
  return row ?? null;
}

/** The officer puts their name on the case and promises the next update. Doing it again sets a new time. */
export async function takeCase(db: Db, user: SessionUser, paperId: string, nextUpdateAt: Date | null, now: Date): Promise<"OK" | "NOT_FOUND" | "BAD_TIME"> {
  if (user.role !== "OFFICER" || !isId(paperId)) return "NOT_FOUND";
  return db.transaction(async (tx) => {
    const [paper] = await tx.select().from(papers).where(eq(papers.id, paperId)).for("update");
    const [found] = await tx.select().from(urgentCases).where(eq(urgentCases.paperId, paperId));
    if (!paper || !found) return "NOT_FOUND";
    if (!nextUpdateAt || nextUpdateAt <= now) return "BAD_TIME";
    await tx.update(urgentCases).set({ officerId: user.id, nextUpdateAt }).where(eq(urgentCases.paperId, paperId));
    await record(tx, user, paperId, "caseTaken");
    await notify(tx, [{ userId: paper.studentId, link: paperPathForStudent(paperId), text: notice("caseTaken", { name: user.name, subject: paper.subject }) }]);
    return "OK";
  });
}
