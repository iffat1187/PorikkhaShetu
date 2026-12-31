"use server";

import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, getLanguage } from ".";

const YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Saving the cookie makes Next.js draw the same page again, in the new language. */
export async function switchLanguage(): Promise<void> {
  const next = (await getLanguage()) === "bn" ? "en" : "bn";
  (await cookies()).set(LANGUAGE_COOKIE, next, { path: "/", maxAge: YEAR_SECONDS, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}
