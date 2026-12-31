import { eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { papers, scribeProfiles, studentProfiles } from "@/db/schema";
import { type ClassFlag, classFlag } from "@/domain/eligibility";
import { attendanceWindow, findClashes } from "@/domain/window";
import { loadCommitments } from "./commitments";
import { getSettings } from "./settings";

export type Flags = { classFlag: ClassFlag; scribeClass: number | null; sscClassLimit: number; clash: boolean };
export type FlagRequest = { paperId: string; scribeId: string };

/**
 * Advice about each scribe on each paper, in the order asked for.
 * It says only that a clash exists, never what the scribe's other commitment is.
 */
export async function getFlags(db: Db, requests: FlagRequest[]): Promise<Flags[]> {
  if (requests.length === 0) return [];
  const paperIds = [...new Set(requests.map(({ paperId }) => paperId))];
  const scribeIds = [...new Set(requests.map(({ scribeId }) => scribeId))];

  const { sscClassLimit, reportingMinutes } = await getSettings(db);
  const paperRows = await db
    .select({ paper: papers, level: studentProfiles.level })
    .from(papers)
    .leftJoin(studentProfiles, eq(studentProfiles.userId, papers.studentId))
    .where(inArray(papers.id, paperIds));
  const scribeRows = await db.select().from(scribeProfiles).where(inArray(scribeProfiles.userId, scribeIds));
  const commitments = await loadCommitments(db, scribeIds, reportingMinutes);

  const paperById = new Map(paperRows.map((row) => [row.paper.id, row]));
  const classById = new Map(scribeRows.map((row) => [row.userId, row.currentClass]));

  return requests.map(({ paperId, scribeId }) => {
    const row = paperById.get(paperId);
    const scribeClass = classById.get(scribeId) ?? null;
    const others = commitments.filter((item) => item.scribeId === scribeId && item.paperId !== paperId);
    return {
      classFlag: row?.level && scribeClass !== null ? classFlag(row.level, scribeClass, sscClassLimit) : "NO_LIMIT_SET",
      scribeClass,
      sscClassLimit,
      clash: row ? findClashes(attendanceWindow(row.paper, reportingMinutes), others).length > 0 : false,
    };
  });
}
