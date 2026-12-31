"use server";

import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { journeyCounts } from "@/db/schema";

const LABELS = ["SAFE", "TIGHT", "RISKY", "NOT_POSSIBLE"];

/** Counts one answer. There is one row for each answer, so nobody can fill the database with it. */
export async function countJourney(label: string): Promise<void> {
  if (!LABELS.includes(label)) return;
  try {
    await getDb().insert(journeyCounts).values({ label, total: 1 }).onConflictDoUpdate({ target: journeyCounts.label, set: { total: sql`${journeyCounts.total} + 1` } });
  } catch {
    // The visitor already has their answer. A missed count does not matter.
  }
}
