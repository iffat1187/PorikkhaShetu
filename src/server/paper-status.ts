import { desc, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { checks, nominations } from "@/db/schema";
import type { CheckState } from "@/domain/check";
import { type StatusResult, paperStatus } from "@/domain/status";

export type NominationWithCheck = typeof nominations.$inferSelect & { checkId: string | null; checkState: CheckState | null };

/** Every nomination on these papers, each with its latest check. */
export async function loadNominations(db: Db, paperIds: string[]): Promise<NominationWithCheck[]> {
  if (paperIds.length === 0) return [];
  const rows = await db.select().from(nominations).where(inArray(nominations.paperId, paperIds));

  const latest = new Map<string, { id: string; state: CheckState }>();
  if (rows.length > 0) {
    const found = await db
      .select({ nominationId: checks.nominationId, id: checks.id, state: checks.state })
      .from(checks)
      .where(inArray(checks.nominationId, rows.map(({ id }) => id)))
      .orderBy(desc(checks.version));
    for (const { nominationId, ...check } of found) if (!latest.has(nominationId)) latest.set(nominationId, check);
  }
  return rows.map((row) => ({ ...row, checkId: latest.get(row.id)?.id ?? null, checkState: latest.get(row.id)?.state ?? null }));
}

/** Works out the status of each paper from its nominations and their latest checks. Nothing is stored. */
export async function getPaperStatuses(db: Db, paperIds: string[]): Promise<Map<string, StatusResult>> {
  const rows = await loadNominations(db, paperIds);

  return new Map(
    paperIds.map((paperId) => [paperId, paperStatus(rows.filter((row) => row.paperId === paperId))]),
  );
}
