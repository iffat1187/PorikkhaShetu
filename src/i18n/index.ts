import { cookies } from "next/headers";
import { bn } from "./bn";
import { type Text, en } from "./en";

export type Language = "en" | "bn";
export const LANGUAGE_COOKIE = "language";

/** English unless the visitor chose Bangla. */
export async function getLanguage(): Promise<Language> {
  return (await cookies()).get(LANGUAGE_COOKIE)?.value === "bn" ? "bn" : "en";
}

/** Pages call this instead of importing a language directly. */
export async function getText(): Promise<Text> {
  return (await getLanguage()) === "bn" ? bn : en;
}
