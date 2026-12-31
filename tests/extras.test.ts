import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { journeyCounts, papers, urgentCases } from "@/db/schema";
import { SEED } from "@/db/seed";
import { normalise } from "@/domain/check";
import { asciiDigits, banglaDigits } from "@/domain/digits";
import { backupOptions, parseHours, parseTaka, planBudget } from "@/domain/journey";
import { DAY_MS, HOUR_MS, dhakaDate, dhakaTime, fromDhaka } from "@/domain/time";
import { bn } from "@/i18n/bn";
import { en } from "@/i18n/en";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { type SessionUser, findUser } from "@/server/auth";
import { getHistory } from "@/server/history";
import { nominate } from "@/server/nominations";
import { listNotifications } from "@/server/notify";
import { decide } from "@/server/officer";
import { paperToForm, reportStudentArrival, updatePaper } from "@/server/papers";
import { getCheck, sendAnswers } from "@/server/plan-check";
import { getImpact, listNeedsScribe, listNotReady } from "@/server/readiness";
import { getRoomCheck, sendRoomAnswers } from "@/server/room-check";
import { replyToInvitation, reportAbsence } from "@/server/scribe";
import { getCase, listCases, takeCase } from "@/server/urgent";
import { NOW, createTestDb } from "./test-db";

let db: Db;
let student: SessionUser, joy: SessionUser, rafi: SessionUser, mitu: SessionUser, officer: SessionUser, coordinator: SessionUser, doyel: SessionUser, admin: SessionUser;
beforeEach(async () => {
  db = await createTestDb();
  const load = async (id: string) => (await findUser(db, id))!;
  student = await load(SEED.student); joy = await load(SEED.otherStudent); rafi = await load(SEED.scribeMain); mitu = await load(SEED.scribeStandby);
  officer = await load(SEED.officer); coordinator = await load(SEED.coordinator); doyel = await load(SEED.coordinatorDoyel); admin = await load(SEED.admin);
});
const formOf = async (id: string) => paperToForm((await db.select().from(papers).where(eq(papers.id, id)))[0]!);

describe("budget and backup options (A1, A11)", () => {
  const trip = { previousExamEnd: fromDhaka("2027-01-15", "12:00"), nextExamStart: fromDhaka("2027-01-15", "23:00"), travelHours: 10, delayHours: 3, restHours: 7, reportingHours: 1 };

  it("adds up the costs against the budget", () => {
    const costs = { fees: 1000, travel: 1500, stay: 2000, food: 600 };
    expect(planBudget(costs, 5000)).toEqual({ total: 5100, left: -100 });
    expect(planBudget(costs, 5100).left).toBe(0);
    expect(planBudget(costs, null)).toEqual({ total: 5100, left: null });
    expect(["1,500", "", "১৫০০", "-5", "12.5", "x"].map(parseTaka)).toEqual([1500, 0, 1500, null, null, null]);
  });

  it("says when the next exam would have to start, and how far a centre could be", () => {
    const { earliestStart, longestTravelHours } = backupOptions(trip);
    expect([dhakaDate(earliestStart), dhakaTime(earliestStart)]).toEqual(["2027-01-16", "09:00"]); // 12:00 + 20 + 1 hours
    expect(longestTravelHours).toBeNull(); // 10 hours are left, and delays and rest already take them.
    expect(backupOptions({ ...trip, restHours: 2 }).longestTravelHours).toBe(5);
  });
});

describe("Bangla (A3)", () => {
  const leaves = (value: unknown, path = ""): [string, string][] =>
    typeof value === "string" ? [[path, value]] : Object.entries(value as object).flatMap(([key, item]) => leaves(item, `${path}.${key}`));

  it("has the same places for values in every sentence, and is really in Bangla", () => {
    const { docs: _en, ...english } = en;
    const { docs: _bn, ...bangla } = bn;
    expect([_en, _bn]).toHaveLength(2);
    const translated = new Map(leaves(bangla));
    const places = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([place]) => place).sort();
    const latin = [".appName", ".nav.language", ".home.sample.main", ".home.sample.standby", ".dates.digits"];
    for (const [path, text] of leaves(english)) {
      expect(places(translated.get(path) ?? ""), path).toEqual(places(text));
      const onlyValues = text.replace(/\{\w+\}|[\s,.:]/g, "") === "";
      if (!latin.includes(path) && !onlyValues) expect(translated.get(path), path).toMatch(/[\u0980-\u09ff]/);
    }
  });

  it("uses Bangla numerals, and reads them too", () => {
    const moment = fromDhaka("2027-01-15", "10:05");
    expect(formatDate(moment, bn.dates)).toBe("শুক্রবার, ১৫ জানুয়ারি ২০২৭");
    expect(formatTime(moment, bn.dates)).toBe("১০:০৫ এএম");
    expect(formatTime(moment, en.dates)).toBe("10:05 am");
    expect(fill(bn.papers.minutes, { count: 30 })).toBe("৩০ মিনিট");
    expect(asciiDigits(banglaDigits("204"))).toBe("204");
    expect(normalise("২০৪")).toBe(normalise(" 204 "));
    expect(parseHours("২.৫")).toBe(2.5);
  });

  it("shows a saved notice in the reader's language", async () => {
    await nominate(db, student, SEED.paperNoScribe, { MAIN: SEED.scribeMain });
    expect((await listNotifications(db, rafi)).map(({ text }) => text)).toContain("You are invited to be the main scribe for Mathematics.");
    expect((await listNotifications(db, rafi, bn)).map(({ text }) => text)).toContain("Mathematics পরীক্ষায় প্রধান শ্রুতিলেখক হওয়ার আমন্ত্রণ পেয়েছেন।");
  });
});

describe("check with pictures and numbers (A2)", () => {
  const id = SEED.paperReady;
  const right = { room: "204", startTime: "10:00", extraMinutes: "30" };

  it("hides answers, reopens only what differs, and then agrees", async () => {
    expect(await sendRoomAnswers(db, coordinator, id, { ...right, room: "Secret 9" }, NOW)).toEqual({ ok: true, outcome: "WAITING" });
    const view = await getRoomCheck(db, student, id);
    expect(view).toMatchObject({ open: ["room", "startTime", "extraMinutes"], sent: { me: false, other: true }, agreed: null });
    expect(JSON.stringify(view)).not.toMatch(/Secret|204/);
    expect(await sendRoomAnswers(db, student, id, { ...right, room: "২০৪", extraMinutes: "030" }, NOW)).toEqual({ ok: true, outcome: "DIFFER" });
    for (const person of [student, coordinator]) expect(await getRoomCheck(db, person, id)).toMatchObject({ open: ["room"], differed: true, sent: { me: false } });
    await sendRoomAnswers(db, student, id, right, NOW);
    expect(await sendRoomAnswers(db, coordinator, id, right, NOW)).toEqual({ ok: true, outcome: "AGREED" });
    expect((await getRoomCheck(db, student, id))!.agreed).toEqual(right);
    expect(await sendRoomAnswers(db, student, id, right, NOW)).toEqual({ ok: false, error: "NOT_OPEN" });
  });

  it("blocks a shared mistake, bad input and other people, and starts again when the paper changes", async () => {
    for (const person of [student, coordinator]) await sendRoomAnswers(db, person, id, { ...right, startTime: "14:00" }, NOW);
    expect((await getRoomCheck(db, student, id))!.open).toEqual(["startTime"]);
    expect(await sendRoomAnswers(db, student, id, { ...right, startTime: "25:00" }, NOW)).toEqual({ ok: false, error: "INVALID", fields: ["startTime"] });
    for (const person of [joy, rafi, officer, doyel]) {
      expect(await getRoomCheck(db, person, id)).toBeNull();
      expect(await sendRoomAnswers(db, person, id, right, NOW)).toEqual({ ok: false, error: "NOT_FOUND" });
    }
    await updatePaper(db, student, id, { ...(await formOf(id)), room: "9" });
    expect(await getRoomCheck(db, student, id)).toMatchObject({ differed: false, open: ["room", "startTime", "extraMinutes"] });
  });
});

describe("officer lists (A4, A8)", () => {
  it("lists only exams in the next seven days that are not Ready", async () => {
    const rows = await listNotReady(db, officer, NOW);
    expect(rows.map(({ subject, studentName }) => `${studentName}: ${subject}`)).toEqual([
      "Joy Sample: Bangla First Paper", "Tara Demo: English First Paper", "Joy Sample: English First Paper",
    ]);
    expect(await listNotReady(db, student, NOW)).toEqual([]);
  });

  it("suggests free scribes within the limit, best match first", async () => {
    const needs = await listNeedsScribe(db, officer, NOW);
    const maths = needs.find(({ paperId }) => paperId === SEED.paperNoScribe)!;
    // Rafi has a class then, and Shuvo is in Class 9.
    expect(maths.suggestions.map(({ name }) => name)).toEqual(["Mitu Demo", "Lima Sample"]);
    expect(maths.suggestions[0]).toMatchObject({ knowsSubject: true, sameCity: true });
    expect(needs.some(({ paperId }) => paperId === SEED.paperReady)).toBe(false);
    expect(await listNeedsScribe(db, student, NOW)).toEqual([]);
  });
});

describe("urgent case (A9)", () => {
  const later = new Date(NOW.getTime() + 2 * HOUR_MS);

  it("opens when both scribes are gone, is taken by a named officer, and closes when a scribe accepts", async () => {
    await reportAbsence(db, rafi, SEED.nominationReadyMain);
    expect(await getCase(db, SEED.paperReady)).toBeNull();
    await reportAbsence(db, mitu, SEED.nominationReadyStandby);
    expect(await getCase(db, SEED.paperReady)).toEqual({ officerName: null, nextUpdateAt: null });
    expect((await listNotifications(db, officer))[0]!.text).toContain("Urgent: both scribes for Tara Demo");

    expect(await takeCase(db, student, SEED.paperReady, later, NOW)).toBe("NOT_FOUND");
    expect(await takeCase(db, officer, SEED.paperReady, null, NOW)).toBe("BAD_TIME");
    expect(await takeCase(db, officer, SEED.paperReady, NOW, NOW)).toBe("BAD_TIME");
    expect(await takeCase(db, officer, SEED.paperReady, later, NOW)).toBe("OK");
    expect(await getCase(db, SEED.paperReady)).toEqual({ officerName: "Officer Demo", nextUpdateAt: later });
    expect(await listCases(db, student)).toEqual([]);

    await nominate(db, student, SEED.paperReady, { MAIN: SEED.scribeMain });
    expect(await listCases(db, officer)).toHaveLength(1);
    const { nominations } = await import("@/db/schema");
    const invited = (await db.select().from(nominations).where(eq(nominations.paperId, SEED.paperReady))).find(({ response }) => response === "INVITED")!;
    await replyToInvitation(db, rafi, invited.id, "ACCEPTED");
    expect(await db.select().from(urgentCases)).toEqual([]);
  });
});

describe("history and saved agreement (A5, A6)", () => {
  it("records who did what, for the student and officers only", async () => {
    await decide(db, officer, SEED.nominationAtRiskStandby, { decision: "APPROVED", reason: "Fine" }, NOW);
    await updatePaper(db, student, SEED.paperAtRisk, { ...(await formOf(SEED.paperAtRisk)), room: "7" });
    const history = (await getHistory(db, student, SEED.paperAtRisk))!;
    expect(history.events.map(({ kind, name }) => [kind, name])).toEqual([["approved", "Officer Demo"], ["paperChanged", "Tara Demo"]]);
    expect(fill(en.history.events.approved, history.events[0]!.values)).toBe("Approved Mitu Demo. Reason: Fine");
    expect(await getHistory(db, officer, SEED.paperAtRisk)).not.toBeNull();
    for (const person of [joy, rafi, coordinator, admin]) expect(await getHistory(db, person, SEED.paperAtRisk)).toBeNull();
    expect(await getHistory(db, officer, "not-an-id")).toBeNull();
  });

  it("keeps the time of each confirmation", async () => {
    const { confirmedAt } = (await getCheck(db, student, SEED.checkReadyMain))!;
    expect(confirmedAt.me).toEqual(confirmedAt.other);
    expect(dhakaDate(confirmedAt.me!)).toBe("2027-01-07");
  });
});

it("records the student's arrival once, from the exam day (A12)", async () => {
  const before = new Date(NOW.getTime() - DAY_MS);
  expect(await reportStudentArrival(db, student, SEED.paperReady, "Ma", before)).toBe("TOO_EARLY");
  expect(await reportStudentArrival(db, joy, SEED.paperReady, "Ma", NOW)).toBe("NOT_FOUND");
  expect(await reportStudentArrival(db, student, SEED.paperReady, "  ", NOW)).toBe("NO_CONTACT");
  expect(await reportStudentArrival(db, student, SEED.paperReady, "Ma", NOW)).toBe("OK");
  await reportStudentArrival(db, student, SEED.paperReady, "Baba", new Date(NOW.getTime() + HOUR_MS));
  const [paper] = await db.select().from(papers).where(eq(papers.id, SEED.paperReady));
  expect(paper).toMatchObject({ familyContact: "Ma", studentArrivedAt: NOW });
});

it("counts impact from the data, for officers and admins (A13)", async () => {
  expect(await getImpact(db, officer, NOW)).toEqual({ due: 4, readyInTime: 1, mismatchesCaught: 0, journeys: 0, hardJourneys: 0 });
  const answers = { date: "2027-01-20", startTime: "10:00", centre: SEED.centreShapla, room: "204", meetingPoint: "main-gate" };
  await sendAnswers(db, rafi, SEED.checkAtRiskMain, { ...answers, startTime: "14:00" }, NOW);
  await sendAnswers(db, student, SEED.checkAtRiskMain, answers, NOW);
  await db.insert(journeyCounts).values([{ label: "SAFE", total: 3 }, { label: "RISKY", total: 2 }]);
  expect(await getImpact(db, admin, NOW)).toMatchObject({ mismatchesCaught: 1, journeys: 5, hardJourneys: 2 });
  expect(await getImpact(db, student, NOW)).toBeNull();
});
