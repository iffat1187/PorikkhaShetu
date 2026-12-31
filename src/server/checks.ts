import { and, eq, inArray, max, ne } from "drizzle-orm";
import type { Db } from "@/db";
import { checks, nominations } from "@/db/schema";

/*
 * Call these inside a transaction that has already checked who may make the change.
 * Answers and confirmations belong to one version, so a new version always starts empty.
 */

/** Opens a new, empty check for a nomination. The scribe has just accepted, or the plan has changed. */
export async function openCheck(tx: Db, nominationId: string): Promise<string> {
  const [last] = await tx
    .select({ version: max(checks.version) })
    .from(checks)
    .where(eq(checks.nominationId, nominationId));
  const [created] = await tx
    .insert(checks)
    .values({ nominationId, version: (last?.version ?? 0) + 1 })
    .returning({ id: checks.id });
  return created!.id;
}

/** Closes the live check of a nomination, if there is one. The scribe has left or was rejected. */
export async function closeChecks(tx: Db, nominationId: string): Promise<void> {
  await tx
    .update(checks)
    .set({ state: "CLOSED" })
    .where(and(eq(checks.nominationId, nominationId), ne(checks.state, "CLOSED")));
}

/** Closes every live check on a paper and opens a new version of each. Returns how many started again. */
export async function restartChecks(tx: Db, paperId: string): Promise<number> {
  const onPaper = tx.select({ id: nominations.id }).from(nominations).where(eq(nominations.paperId, paperId));
  const closed = await tx
    .update(checks)
    .set({ state: "CLOSED" })
    .where(and(inArray(checks.nominationId, onPaper), ne(checks.state, "CLOSED")))
    .returning({ nominationId: checks.nominationId });
  for (const { nominationId } of closed) await openCheck(tx, nominationId);
  return closed.length;
}
