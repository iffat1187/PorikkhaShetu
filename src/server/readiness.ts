import { and, asc, eq, gt, lte } from "drizzle-orm";
import type { Db } from "@/db";
import { auditEvents, centres, checks, confirmations, journeyCounts, papers, scribeProfiles, users } from "@/db/schema";
import { type JourneyLabel } from "@/domain/journey";
import { type StatusResult, activeNomination, isLive, paperStatus } from "@/domain/status";
import { DAY_MS } from "@/domain/time";
import type { SessionUser } from "./auth";
import { getFlags } from "./flags";
import { loadNominations } from "./paper-status";

const READY_DAYS = 7;
const MAX_SUGGESTIONS = 3;

export type LatePaper = { paperId: string; subject: string; startsAt: Date; studentName: string; status: StatusResult };

/** Exams in the next seven days that are not Ready, soonest first. */
export async function listNotReady(db: Db, user: SessionUser, now: Date): Promise<LatePaper[]> {
  if (user.role !== "OFFICER") return [];
  const rows = await db
    .select({ paper: papers, studentName: users.name })
    .from(papers)
    .innerJoin(users, eq(users.id, papers.studentId))
    .where(and(gt(papers.startsAt, now), lte(papers.startsAt, new Date(now.getTime() + READY_DAYS * DAY_MS))))
    .orderBy(asc(papers.startsAt), asc(papers.id));
  const all = await loadNominations(db, rows.map(({ paper }) => paper.id));
  return rows
    .map(({ paper, studentName }) => ({
      paperId: paper.id, subject: paper.subject, startsAt: paper.startsAt, studentName,
      status: paperStatus(all.filter((row) => row.paperId === paper.id)),
    }))
    .filter(({ status }) => status.status !== "READY");
}

export type Suggestion = { name: string; scribeClass: number; languages: string[]; subjects: string[]; city: string; knowsSubject: boolean; sameCity: boolean };
export type NeedsScribe = { paperId: string; subject: string; startsAt: Date; studentName: string; city: string; suggestions: Suggestion[] };

/** Coming papers with nobody nominated, each with free scribes: those who know the subject first, then those in the same city. */
export async function listNeedsScribe(db: Db, user: SessionUser, now: Date): Promise<NeedsScribe[]> {
  if (user.role !== "OFFICER") return [];
  const rows = await db
    .select({ paper: papers, studentName: users.name, city: centres.city })
    .from(papers)
    .innerJoin(users, eq(users.id, papers.studentId))
    .innerJoin(centres, eq(centres.id, papers.centreId))
    .where(gt(papers.startsAt, now))
    .orderBy(asc(papers.startsAt), asc(papers.id));
  const taken = new Set((await loadNominations(db, rows.map(({ paper }) => paper.id))).filter(isLive).map(({ paperId }) => paperId));
  const open = rows.filter(({ paper }) => !taken.has(paper.id));
  const scribes = await db.select({ profile: scribeProfiles, name: users.name }).from(scribeProfiles).innerJoin(users, eq(users.id, scribeProfiles.userId));
  const flags = await getFlags(db, open.flatMap(({ paper }) => scribes.map(({ profile }) => ({ paperId: paper.id, scribeId: profile.userId }))));

  return open.map(({ paper, studentName, city }, row) => ({
    paperId: paper.id, subject: paper.subject, startsAt: paper.startsAt, studentName, city,
    suggestions: scribes
      .filter((_, index) => {
        const flag = flags[row * scribes.length + index]!;
        return !flag.clash && flag.classFlag !== "ABOVE_LIMIT";
      })
      .map(({ profile, name }) => ({
        name, scribeClass: profile.currentClass, languages: profile.languages, subjects: profile.subjects, city: profile.city,
        knowsSubject: profile.subjects.some((subject) => paper.subject.toLowerCase().includes(subject.toLowerCase())),
        sameCity: profile.city !== "" && profile.city === city,
      }))
      .sort((a, b) => Number(b.knowsSubject) - Number(a.knowsSubject) || Number(b.sameCity) - Number(a.sameCity) || a.name.localeCompare(b.name))
      .slice(0, MAX_SUGGESTIONS),
  }));
}

/** When a Ready paper became ready: the last approval or confirmation it needed. */
async function readySince(db: Db, paperIds: string[]): Promise<Map<string, Date>> {
  const all = await loadNominations(db, paperIds);
  const confirmed = await db.select({ nominationId: checks.nominationId, at: confirmations.confirmedAt }).from(confirmations).innerJoin(checks, eq(checks.id, confirmations.checkId)).where(eq(checks.state, "CONFIRMED"));
  const since = new Map<string, Date>();
  for (const paperId of paperIds) {
    const rows = all.filter((row) => row.paperId === paperId);
    if (paperStatus(rows).status !== "READY") continue;
    const active = activeNomination(rows)!;
    const times = [
      ...rows.filter(isLive).flatMap(({ decidedAt, activatedAt }) => [decidedAt, activatedAt]),
      ...confirmed.filter(({ nominationId }) => nominationId === active.id).map(({ at }) => at),
    ].filter((time) => time !== null);
    since.set(paperId, new Date(Math.max(...times.map((time) => time.getTime()))));
  }
  return since;
}

export type Impact = { due: number; readyInTime: number; mismatchesCaught: number; journeys: number; hardJourneys: number };

export async function getImpact(db: Db, user: SessionUser, now: Date): Promise<Impact | null> {
  if (user.role !== "OFFICER" && user.role !== "ADMIN") return null;
  // Only papers whose seven-day mark has passed can be judged.
  const due = await db.select().from(papers).where(lte(papers.startsAt, new Date(now.getTime() + READY_DAYS * DAY_MS)));
  const since = await readySince(db, due.map(({ id }) => id));
  const readyInTime = due.filter(({ id, startsAt }) => (since.get(id)?.getTime() ?? Infinity) <= startsAt.getTime() - READY_DAYS * DAY_MS).length;
  const mismatches = await db
    .select({ at: auditEvents.createdAt, startsAt: papers.startsAt })
    .from(auditEvents)
    .innerJoin(papers, eq(papers.id, auditEvents.paperId))
    .where(eq(auditEvents.kind, "mismatch"));
  const counts = await db.select().from(journeyCounts);
  const sum = (labels: string[]) => counts.filter(({ label }) => labels.includes(label)).reduce((total, { total: count }) => total + count, 0);
  return {
    due: due.length,
    readyInTime,
    mismatchesCaught: mismatches.filter(({ at, startsAt }) => at < startsAt).length,
    journeys: sum(["SAFE", "TIGHT", "RISKY", "NOT_POSSIBLE"]),
    hardJourneys: sum(["RISKY", "NOT_POSSIBLE"] satisfies JourneyLabel[]),
  };
}
