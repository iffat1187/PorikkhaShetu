import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { type Role, type SessionUser, findUser } from "./auth";
import { SESSION_HOURS, readSession, sessionSecret, signSession } from "./token";

const COOKIE = "porikkha_session";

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
  (await cookies()).delete(COOKIE);
}

/** Looked up once per request, from the database, so a removed account stops working at once. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const userId = await readSession(token, sessionSecret());
  return userId ? findUser(getDb(), userId) : null;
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
