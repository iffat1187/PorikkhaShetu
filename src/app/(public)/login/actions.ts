"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { type LoginResult, hashAddress, login } from "@/server/auth";
import { HOME, startSession } from "@/server/session";
import { sessionSecret } from "@/server/token";

const Credentials = z.object({
  email: z.string().trim().max(200).pipe(z.email()),
  password: z.string().min(1).max(200),
});

export type LoginError = "INVALID" | "TOO_MANY" | "UNAVAILABLE";
export type LoginState = { email: string; fields: ("email" | "password")[]; error?: LoginError };

export async function loginAction(_previous: LoginState, form: FormData): Promise<LoginState> {
  const typedEmail = String(form.get("email") ?? "").slice(0, 200);
  const parsed = Credentials.safeParse({ email: typedEmail, password: form.get("password") });
  if (!parsed.success) {
    const invalid = new Set(parsed.error.issues.map((issue) => issue.path[0]));
    return { email: typedEmail, fields: (["email", "password"] as const).filter((field) => invalid.has(field)) };
  }

  let result: LoginResult;
  try {
    const address = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    result = await login(getDb(), { ...parsed.data, addressHash: hashAddress(address, sessionSecret()) }, new Date());
    if (result.ok) await startSession(result.user.id);
  } catch (error) {
    console.error("Login failed", error instanceof Error ? error.message : "unknown error");
    return { email: typedEmail, fields: [], error: "UNAVAILABLE" };
  }

  if (!result.ok) return { email: typedEmail, fields: [], error: result.error };
  redirect(HOME[result.user.role]);
}
