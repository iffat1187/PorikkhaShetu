import { hash } from "bcryptjs";
import { sql } from "drizzle-orm";
import type { Answers } from "@/domain/check";
import { type HistoryKey, notice } from "@/i18n/message";
import { DEFAULT_SSC_CLASS_LIMIT } from "@/domain/eligibility";
import { addDays, dhakaDate, fromDhaka } from "@/domain/time";
import { DEFAULT_REPORTING_MINUTES } from "@/domain/window";
import type { Db } from "./index";
import { emailIndex } from "./crypto";
import { DEMO_ACCOUNTS } from "./demo-accounts";
import * as t from "./schema";

/** Fixed ids, so a reset keeps people logged in. Every person and place here is made up. */
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const SEED = {
  centreShapla: uid(1),
  centreDoyel: uid(2),
  student: uid(11),
  scribeMain: uid(12),
  scribeStandby: uid(13),
  officer: uid(14),
  coordinator: uid(15),
  admin: uid(16),
  otherStudent: uid(17),
  seniorScribe: uid(18),
  spareScribe: uid(19),
  coordinatorDoyel: uid(20),
  paperReady: uid(31),
  paperAtRisk: uid(32),
  paperNoScribe: uid(33),
  otherPaperToday: uid(34),
  otherPaperDoyel: uid(35),
  nominationReadyMain: uid(41),
  nominationReadyStandby: uid(42),
  nominationAtRiskMain: uid(43),
  nominationAtRiskStandby: uid(44),
  checkReadyMain: uid(51),
  checkReadyStandby: uid(52),
  checkAtRiskMain: uid(53),
} as const;

/** Not a bcrypt hash, so nobody can log in as the background characters. */
const NO_LOGIN = "!";

/** Replaces ALL data with the demo story, dated relative to `now`. */
export async function seedDemo(db: Db, now: Date): Promise<void> {
  const hashes = new Map<string, string>();
  for (const { password } of DEMO_ACCOUNTS) {
    if (!hashes.has(password)) hashes.set(password, await hash(password, 12));
  }
  const login = (key: (typeof DEMO_ACCOUNTS)[number]["key"]) => {
    const account = DEMO_ACCOUNTS.find((a) => a.key === key)!;
    return { role: account.role, email: account.email, passwordHash: hashes.get(account.password)! };
  };

  const today = dhakaDate(now);
  const day = (offset: number, time: string) => fromDhaka(addDays(today, offset), time);

  await db.transaction(async (tx) => {
    await tx.execute(sql`truncate table ${t.centres}, ${t.users}, ${t.settings}, ${t.loginAttempts}, ${t.journeyCounts} cascade`);

    await tx.insert(t.settings).values([
      { key: "sscClassLimit", value: String(DEFAULT_SSC_CLASS_LIMIT) },
      { key: "reportingMinutes", value: String(DEFAULT_REPORTING_MINUTES) },
    ]);

    await tx.insert(t.centres).values([
      {
        id: SEED.centreShapla,
        name: "Shapla Demo Centre",
        city: "Chattogram",
        office: "Exam office, ground floor. office@shapla.demo.test",
        meetingPoints: [
          { id: "main-gate", name: "Main gate" },
          { id: "ground-office", name: "Office on the ground floor" },
          { id: "library-door", name: "Library door" },
        ],
      },
      {
        id: SEED.centreDoyel,
        name: "Doyel Demo Centre",
        city: "Khulna",
        office: "Help desk. office@doyel.demo.test",
        meetingPoints: [
          { id: "front-gate", name: "Front gate" },
          { id: "help-desk", name: "Help desk" },
        ],
      },
    ]);

    const people: Omit<typeof t.users.$inferInsert, "emailHash">[] = [
      { id: SEED.student, name: "Tara Demo", ...login("student") },
      { id: SEED.scribeMain, name: "Rafi Demo", ...login("scribeMain") },
      { id: SEED.scribeStandby, name: "Mitu Demo", ...login("scribeStandby") },
      { id: SEED.officer, name: "Officer Demo", ...login("officer") },
      { id: SEED.coordinator, name: "Coordinator Demo", centreId: SEED.centreShapla, ...login("coordinator") },
      { id: SEED.admin, name: "Admin Demo", ...login("admin") },
      { id: SEED.otherStudent, role: "STUDENT", name: "Joy Sample", email: "joy@sample.test", passwordHash: NO_LOGIN },
      { id: SEED.seniorScribe, role: "SCRIBE", name: "Shuvo Sample", email: "shuvo@sample.test", passwordHash: NO_LOGIN },
      { id: SEED.spareScribe, role: "SCRIBE", name: "Lima Sample", email: "lima@sample.test", passwordHash: NO_LOGIN },
      {
        id: SEED.coordinatorDoyel,
        role: "COORDINATOR",
        name: "Doyel Sample",
        email: "doyel@sample.test",
        passwordHash: NO_LOGIN,
        centreId: SEED.centreDoyel,
      },
    ];
    await tx.insert(t.users).values(people.map((person) => ({ ...person, emailHash: emailIndex(person.email) })));

    await tx.insert(t.studentProfiles).values([
      { userId: SEED.student, level: "SSC", institution: "Demo School for the Blind" },
      { userId: SEED.otherStudent, level: "SSC", institution: "Sample High School" },
    ]);
    await tx.insert(t.scribeProfiles).values([
      { userId: SEED.scribeMain, currentClass: 8, city: "Chattogram", languages: ["Bangla", "English"], subjects: ["Bangla", "English"] },
      { userId: SEED.scribeStandby, currentClass: 7, city: "Chattogram", languages: ["Bangla"], subjects: ["Bangla", "Mathematics"] },
      { userId: SEED.seniorScribe, currentClass: 9, city: "Chattogram", languages: ["Bangla", "English"], subjects: ["Mathematics"] },
      { userId: SEED.spareScribe, currentClass: 8, city: "Khulna", languages: ["Bangla", "English"], subjects: ["English"] },
    ]);

    const paper = { studentId: SEED.student, centreId: SEED.centreShapla, room: "204", extraMinutes: 30 };
    await tx.insert(t.papers).values([
      { ...paper, id: SEED.paperReady, subject: "Bangla First Paper", startsAt: day(0, "10:00"), endsAt: day(0, "12:00") },
      { ...paper, id: SEED.paperAtRisk, subject: "English First Paper", startsAt: day(5, "10:00"), endsAt: day(5, "12:00") },
      { ...paper, id: SEED.paperNoScribe, subject: "Mathematics", startsAt: day(9, "10:00"), endsAt: day(9, "12:00") },
      {
        ...paper, id: SEED.otherPaperToday, studentId: SEED.otherStudent, room: "105",
        subject: "Bangla First Paper", startsAt: day(0, "10:00"), endsAt: day(0, "12:00"),
      },
      {
        ...paper, id: SEED.otherPaperDoyel, studentId: SEED.otherStudent, centreId: SEED.centreDoyel, room: "12",
        subject: "English First Paper", startsAt: day(5, "10:00"), endsAt: day(5, "12:00"),
      },
    ]);

    // On the Mathematics day this class starts at 12:15, before extra time ends at 12:30.
    await tx.insert(t.busyBlocks).values([
      { scribeId: SEED.scribeMain, startsAt: day(9, "12:15"), endsAt: day(9, "13:00"), label: "Science class" },
    ]);

    const approved = {
      response: "ACCEPTED", approval: "APPROVED", decidedById: SEED.officer, decidedAt: day(-8, "11:00"),
      reason: "Class and timetable checked.",
    } as const;
    await tx.insert(t.nominations).values([
      { id: SEED.nominationReadyMain, paperId: SEED.paperReady, scribeId: SEED.scribeMain, kind: "MAIN", ...approved },
      { id: SEED.nominationReadyStandby, paperId: SEED.paperReady, scribeId: SEED.scribeStandby, kind: "STANDBY", ...approved },
      { id: SEED.nominationAtRiskMain, paperId: SEED.paperAtRisk, scribeId: SEED.scribeMain, kind: "MAIN", ...approved },
      {
        id: SEED.nominationAtRiskStandby, paperId: SEED.paperAtRisk, scribeId: SEED.scribeStandby,
        kind: "STANDBY", response: "INVITED", approval: "PENDING",
      },
    ]);

    const agreedAt = day(-8, "17:00");
    await tx.insert(t.checks).values([
      {
        id: SEED.checkReadyMain, nominationId: SEED.nominationReadyMain, state: "CONFIRMED",
        studentSubmittedAt: agreedAt, scribeSubmittedAt: agreedAt,
      },
      { id: SEED.checkReadyStandby, nominationId: SEED.nominationReadyStandby },
      { id: SEED.checkAtRiskMain, nominationId: SEED.nominationAtRiskMain },
    ]);

    const agreed: Answers = {
      date: today, startTime: "10:00", centre: SEED.centreShapla, room: "204", meetingPoint: "main-gate",
    };
    const sides = ["STUDENT", "SCRIBE"] as const;
    await tx.insert(t.checkAnswers).values(
      sides.flatMap((side) =>
        (Object.keys(agreed) as (keyof Answers)[]).map((field) => ({
          checkId: SEED.checkReadyMain, side, field, value: agreed[field], submittedAt: agreedAt,
        })),
      ),
    );
    await tx.insert(t.confirmations).values(
      sides.map((side) => ({ checkId: SEED.checkReadyMain, side, confirmedAt: agreedAt })),
    );

    const event = (at: Date, actorId: string, kind: HistoryKey, values = {}) => ({ paperId: SEED.paperReady, actorId, kind, values: JSON.stringify(values), createdAt: at });
    await tx.insert(t.auditEvents).values([
      event(day(-10, "09:00"), SEED.student, "paperAdded"),
      event(day(-10, "09:05"), SEED.student, "nominated", { scribe: "Rafi Demo" }),
      event(day(-10, "09:06"), SEED.student, "nominated", { scribe: "Mitu Demo" }),
      event(day(-9, "18:00"), SEED.scribeMain, "accepted"),
      event(day(-9, "19:00"), SEED.scribeStandby, "accepted"),
      event(day(-8, "11:00"), SEED.officer, "approved", { scribe: "Rafi Demo", reason: approved.reason }),
      event(day(-8, "11:01"), SEED.officer, "approved", { scribe: "Mitu Demo", reason: approved.reason }),
      event(day(-8, "16:30"), SEED.scribeMain, "matched"),
      event(day(-8, "17:00"), SEED.scribeMain, "confirmed"),
      event(day(-8, "17:00"), SEED.student, "confirmed"),
    ]);

    await tx.insert(t.notifications).values([
      {
        userId: SEED.scribeStandby, createdAt: day(-1, "18:00"), link: "/scribe",
        text: notice("invited.STANDBY", { subject: "English First Paper" }),
      },
      {
        userId: SEED.student, createdAt: day(-8, "11:00"), link: `/student/papers/${SEED.paperReady}`,
        text: notice("decided.APPROVED.student", { name: "Rafi Demo", subject: "Bangla First Paper" }),
      },
    ]);
  });
}
