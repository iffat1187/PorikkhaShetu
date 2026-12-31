import { and, count, desc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import { notifications, users } from "@/db/schema";
import { type Text, en } from "@/i18n/en";
import { readNotice } from "@/i18n/message";
import type { SessionUser } from "./auth";
import { isId } from "./ids";

/** `text` comes from notice() in src/i18n/message.ts. */
export type NewNotice = { userId: string; text: string; link?: string };
export type NoticeRow = { id: string; text: string; link: string | null; createdAt: Date; read: boolean };

const LIST_LIMIT = 100;

/** Saves one notification per person and message. Call it inside the transaction that makes the change. */
export async function notify(db: Db, items: NewNotice[]): Promise<void> {
  const unique = [...new Map(items.map((item) => [`${item.userId} ${item.text}`, item])).values()];
  if (unique.length > 0) await db.insert(notifications).values(unique);
}

export async function coordinatorsOf(db: Db, centreId: string): Promise<string[]> {
  const rows = await db.select({ id: users.id }).from(users).where(and(eq(users.role, "COORDINATOR"), eq(users.centreId, centreId)));
  return rows.map(({ id }) => id);
}

export async function listNotifications(db: Db, user: SessionUser, language: Text = en): Promise<NoticeRow[]> {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(LIST_LIMIT);
  return rows.map(({ id, text, link, createdAt, readAt }) => ({ id, text: readNotice(text, language), link, createdAt, read: readAt !== null }));
}

export async function countUnread(db: Db, user: SessionUser): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  return row?.total ?? 0;
}

/** Marks one of the user's own notices as read. Someone else's is reported as not found. */
export async function markRead(db: Db, user: SessionUser, id: string, now: Date): Promise<boolean> {
  if (!isId(id)) return false;
  const own = and(eq(notifications.id, id), eq(notifications.userId, user.id));
  await db.update(notifications).set({ readAt: now }).where(and(own, isNull(notifications.readAt)));
  const [found] = await db.select({ id: notifications.id }).from(notifications).where(own);
  return found !== undefined;
}

export async function markAllRead(db: Db, user: SessionUser, now: Date): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: now })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
}
