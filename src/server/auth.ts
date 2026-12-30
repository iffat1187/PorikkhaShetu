import { compare } from "bcryptjs";
import { and, count, eq, gt, lt } from "drizzle-orm";
import { createHmac } from "node:crypto";
import type { Db } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { MINUTE_MS } from "@/domain/time";

export const MAX_FAILURES = 5;
export const FAILURE_WINDOW_MS = 10 * MINUTE_MS;

/** Compared when the email is unknown, so both cases take about the same time. */
const DUMMY_HASH = "$2b$10$DXX1GKbF6sx9eUC9szuaT.JHgjiBzxUscg/6NAUCBgz2vmZ7sDH1q";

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
  const email = input.email.trim().toLowerCase();
  const windowStart = new Date(now.getTime() - FAILURE_WINDOW_MS);
  const sameSource = and(eq(loginAttempts.email, email), eq(loginAttempts.addressHash, input.addressHash));

  const [failures] = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(and(sameSource, gt(loginAttempts.createdAt, windowStart)));
  if ((failures?.total ?? 0) >= MAX_FAILURES) return { ok: false, error: "TOO_MANY" };

  const [found] = await db
    .select({ ...publicFields, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email));
  const valid = await compare(input.password, found?.passwordHash ?? DUMMY_HASH);

  if (!found || !valid) {
    await db.insert(loginAttempts).values({ email, addressHash: input.addressHash, createdAt: now });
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
