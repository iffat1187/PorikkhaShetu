import { and, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "@/db";
import { busyBlocks, nominations, papers } from "@/db/schema";
import { type Interval, attendanceWindow } from "@/domain/window";

export type Commitment = Interval & { scribeId: string; label: string } & (
  | { type: "BUSY"; paperId: null }
  | { type: "PAPER"; paperId: string }
);

/**
 * Everything these scribes are due to attend: busy blocks, and the full window of each accepted paper.
 * It says what each commitment is, so show it only to that scribe. For anyone else use getFlags.
 */
export async function loadCommitments(db: Db, scribeIds: string[], reportingMinutes: number): Promise<Commitment[]> {
  if (scribeIds.length === 0) return [];
  const blocks = await db.select().from(busyBlocks).where(inArray(busyBlocks.scribeId, scribeIds));
  const accepted = await db
    .select({ scribeId: nominations.scribeId, paper: papers })
    .from(nominations)
    .innerJoin(papers, eq(papers.id, nominations.paperId))
    .where(
      and(
        inArray(nominations.scribeId, scribeIds),
        eq(nominations.response, "ACCEPTED"),
        ne(nominations.approval, "REJECTED"),
      ),
    );
  return [
    ...blocks.map((block): Commitment => ({
      type: "BUSY", scribeId: block.scribeId, paperId: null, label: block.label, start: block.startsAt, end: block.endsAt,
    })),
    ...accepted.map(({ scribeId, paper }): Commitment => ({
      type: "PAPER", scribeId, paperId: paper.id, label: paper.subject, ...attendanceWindow(paper, reportingMinutes),
    })),
  ];
}
