import type { Db } from "@/db";
import { settings } from "@/db/schema";
import { DEFAULT_SSC_CLASS_LIMIT } from "@/domain/eligibility";
import { DEFAULT_REPORTING_MINUTES } from "@/domain/window";

export type Settings = { sscClassLimit: number; reportingMinutes: number };

/** A missing or damaged setting falls back to its default. */
export async function getSettings(db: Db): Promise<Settings> {
  const saved = new Map((await db.select().from(settings)).map(({ key, value }) => [key, value]));
  const whole = (key: keyof Settings, fallback: number) => {
    const value = saved.get(key)?.trim() ?? "";
    return /^\d{1,4}$/.test(value) ? Number(value) : fallback;
  };
  return {
    sscClassLimit: whole("sscClassLimit", DEFAULT_SSC_CLASS_LIMIT),
    reportingMinutes: whole("reportingMinutes", DEFAULT_REPORTING_MINUTES),
  };
}
