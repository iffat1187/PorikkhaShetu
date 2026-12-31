import { asc, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { auditEvents, papers, users } from "@/db/schema";
import type { HistoryKey } from "@/i18n/message";
import type { Role, SessionUser } from "./auth";
import { isId } from "./ids";

/** Call it inside the transaction that makes the change, so the history cannot miss one. */
export async function record(tx: Db, actor: SessionUser, paperId: string, kind: HistoryKey, values: Record<string, string> = {}): Promise<void> {
  await tx.insert(auditEvents).values({ paperId, actorId: actor.id, kind, values: JSON.stringify(values) });
}

export type HistoryEvent = { id: string; kind: HistoryKey; values: Record<string, string>; name: string; role: Role; createdAt: Date };

/** For the student who owns the paper, and for officers. */
export async function getHistory(db: Db, user: SessionUser, paperId: string): Promise<{ subject: string; events: HistoryEvent[] } | null> {
  if (!isId(paperId)) return null;
  const [paper] = await db.select({ subject: papers.subject, studentId: papers.studentId }).from(papers).where(eq(papers.id, paperId));
  if (!paper || !(user.role === "OFFICER" || (user.role === "STUDENT" && paper.studentId === user.id))) return null;
  const rows = await db
    .select({ event: auditEvents, name: users.name, role: users.role })
    .from(auditEvents)
    .innerJoin(users, eq(users.id, auditEvents.actorId))
    .where(eq(auditEvents.paperId, paperId))
    .orderBy(asc(auditEvents.createdAt), asc(auditEvents.id));
  return {
    subject: paper.subject,
    events: rows.map(({ event, name, role }) => ({
      id: event.id, kind: event.kind as HistoryKey, values: JSON.parse(event.values) as Record<string, string>, name, role, createdAt: event.createdAt,
    })),
  };
}
