import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { type Role, type SessionUser, endSessionById, findSessionUser } from "./auth";
import { SESSION_HOURS, readSession, sessionSecret, signSession } from "./token";

/** With this prefix the browser accepts the cookie only over HTTPS and only from this exact site. */
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-porikkha_session" : "porikkha_session";

export const HOME: Record<Role, string> = {
  STUDENT: "/student",
  SCRIBE: "/scribe",
  OFFICER: "/officer",
  COORDINATOR: "/coordinator",
  ADMIN: "/admin",
};

export async function startSession(userId: string): Promise<void> {
  (await cookies()).set(COOKIE, await signSession(userId, sessionSecret()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const session = await readSession(store.get(COOKIE)?.value, sessionSecret());
  // Written again with the same settings, because browsers ignore a plain delete for this kind of cookie.
  store.set(COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  if (session) await endSessionById(getDb(), session, new Date());
}

/** Looked up once per request, from the database, so a removed account stops working at once. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await readSession((await cookies()).get(COOKIE)?.value, sessionSecret());
  return session ? findSessionUser(getDb(), session) : null;
});

export async function requireUser(): Promise<SessionUser> {
  return (await currentUser()) ?? redirect("/login");
}

/** Call this first in every page and action that belongs to one role. */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== role) notFound();
  return user;
}
