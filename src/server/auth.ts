import { compare } from "bcryptjs";
import { and, count, eq, gt, lt, notExists } from "drizzle-orm";
import { createHmac } from "node:crypto";
import type { Db } from "@/db";
import { emailIndex } from "@/db/crypto";
import { endedSessions, loginAttempts, users } from "@/db/schema";
import { MINUTE_MS } from "@/domain/time";
import type { Session } from "./token";

export const MAX_FAILURES = 5;
/** For all emails together, so one address cannot try a common password on every account. */
export const MAX_FAILURES_PER_ADDRESS = 30;
export const FAILURE_WINDOW_MS = 10 * MINUTE_MS;

/** Compared when the email is unknown, so both cases take about the same time. */
const DUMMY_HASH = "$2b$12$V8sRUa1MKMgGrOsBwfmokugOuM/hvRSe2hIIRdGIDI4BEh3n4UpTS";

export type Role = (typeof users.$inferSelect)["role"];
export type SessionUser = { id: string; role: Role; name: string; centreId: string | null };
export type LoginResult = { ok: true; user: SessionUser } | { ok: false; error: "INVALID" | "TOO_MANY" };

const publicFields = { id: users.id, role: users.role, name: users.name, centreId: users.centreId };

/** The network address is stored only as a keyed hash. */
export function hashAddress(address: string, secret: string): string {
  return createHmac("sha256", secret).update(address).digest("hex");
}

export async function login(
  db: Db,
  input: { email: string; password: string; addressHash: string },
  now: Date,
): Promise<LoginResult> {
  const emailHash = emailIndex(input.email);
  const windowStart = new Date(now.getTime() - FAILURE_WINDOW_MS);
  const sameSource = and(eq(loginAttempts.emailHash, emailHash), eq(loginAttempts.addressHash, input.addressHash));

  const [failures] = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(and(sameSource, gt(loginAttempts.createdAt, windowStart)));
  const [fromAddress] = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.addressHash, input.addressHash), gt(loginAttempts.createdAt, windowStart)));
  if ((failures?.total ?? 0) >= MAX_FAILURES || (fromAddress?.total ?? 0) >= MAX_FAILURES_PER_ADDRESS) return { ok: false, error: "TOO_MANY" };

  const [found] = await db
    .select({ ...publicFields, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.emailHash, emailHash));
  const valid = await compare(input.password, found?.passwordHash ?? DUMMY_HASH);

  if (!found || !valid) {
    await db.insert(loginAttempts).values({ emailHash, addressHash: input.addressHash, createdAt: now });
    return { ok: false, error: "INVALID" };
  }

  await db.delete(loginAttempts).where(sameSource);
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, windowStart));
  const { id, role, name, centreId } = found;
  return { ok: true, user: { id, role, name, centreId } };
}

export async function findUser(db: Db, id: string): Promise<SessionUser | null> {
  const [found] = await db.select(publicFields).from(users).where(eq(users.id, id));
  return found ?? null;
}

/** The account behind a session, unless that session was logged out. */
export async function findSessionUser(db: Db, session: Session): Promise<SessionUser | null> {
  const ended = db.select({ id: endedSessions.id }).from(endedSessions).where(eq(endedSessions.id, session.id));
  const [found] = await db.select(publicFields).from(users).where(and(eq(users.id, session.userId), notExists(ended)));
  return found ?? null;
}

export async function endSessionById(db: Db, session: Session, now: Date): Promise<void> {
  await db.insert(endedSessions).values({ id: session.id, expiresAt: session.expiresAt }).onConflictDoNothing();
  await db.delete(endedSessions).where(lt(endedSessions.expiresAt, now)); // Expired cookies fail on their own.
}
