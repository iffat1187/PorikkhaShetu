import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { checks, confirmations, nominations, papers } from "@/db/schema";
import { SEED } from "@/db/seed";
import { type Answers } from "@/domain/check";
import { DAY_MS, dhakaDate } from "@/domain/time";
import { type SessionUser, findUser } from "@/server/auth";
import { getRoster, recordArrival } from "@/server/coordinator";
import { activateStandby, getNominations, nominate } from "@/server/nominations";
import { listNotifications } from "@/server/notify";
import { decide, listPending } from "@/server/officer";
import { getPaperStatuses } from "@/server/paper-status";
import { paperToForm, updatePaper } from "@/server/papers";
import { confirmCheck, getCheck, sendAnswers } from "@/server/plan-check";
import { replyToInvitation, reportAbsence } from "@/server/scribe";
import { NOW, createTestDb } from "./test-db";

let db: Db;
let student: SessionUser, otherStudent: SessionUser, rafi: SessionUser, mitu: SessionUser;
let officer: SessionUser, coordinator: SessionUser, doyel: SessionUser;
beforeEach(async () => {
  db = await createTestDb();
  const load = async (id: string) => (await findUser(db, id))!;
  student = await load(SEED.student);
  otherStudent = await load(SEED.otherStudent);
  rafi = await load(SEED.scribeMain);
  mitu = await load(SEED.scribeStandby);
  officer = await load(SEED.officer);
  coordinator = await load(SEED.coordinator);
  doyel = await load(SEED.coordinatorDoyel);
});

const right: Answers = { date: dhakaDate(NOW), startTime: "10:00", centre: SEED.centreShapla, room: "204", meetingPoint: "main-gate" };
const texts = async (user: SessionUser) => (await listNotifications(db, user)).map(({ text }) => text);
const status = async (paperId: string) => (await getPaperStatuses(db, [paperId])).get(paperId)!;
const agree = async (checkId: string, scribe: SessionUser, answers = right) => {
  for (const person of [student, scribe]) expect((await sendAnswers(db, person, checkId, answers, NOW)).ok).toBe(true);
};

describe("officer review (M7)", () => {
  it("needs a reason for both decisions (T14), and only an officer may decide", async () => {
    const id = SEED.nominationAtRiskStandby;
    for (const decision of ["APPROVED", "REJECTED"]) {
      expect(await decide(db, officer, id, { decision, reason: "   " }, NOW)).toEqual({ ok: false, error: "NO_REASON" });
    }
    expect(await decide(db, student, id, { decision: "APPROVED", reason: "Me" }, NOW)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await listPending(db, student)).toEqual([]);
    expect((await decide(db, officer, id, { decision: "APPROVED", reason: " Fine. " }, NOW)).ok).toBe(true);
    const row = (await getNominations(db, student, SEED.paperAtRisk))!.live.find((item) => item.id === id);
    expect(row).toMatchObject({ approval: "APPROVED", reason: "Fine.", officerName: "Officer Demo", decidedAt: NOW });
    expect(await decide(db, officer, id, { decision: "REJECTED", reason: "Late" }, NOW)).toEqual({ ok: false, error: "ALREADY_DECIDED" });
  });

  it("lists warnings first and can still approve them", async () => {
    await nominate(db, student, SEED.paperNoScribe, { MAIN: SEED.seniorScribe });
    const pending = await listPending(db, officer);
    expect(pending.map(({ scribeName }) => scribeName)).toEqual(["Shuvo Sample", "Mitu Demo"]);
    expect((await decide(db, officer, pending[0]!.id, { decision: "APPROVED", reason: "Allowed." }, NOW)).ok).toBe(true);
  });

  it("closes the check and tells both people after a rejection", async () => {
    await db.update(nominations).set({ approval: "PENDING", reason: null }).where(eq(nominations.id, SEED.nominationAtRiskMain));
    await decide(db, officer, SEED.nominationAtRiskMain, { decision: "REJECTED", reason: "No." }, NOW);
    expect((await getCheck(db, student, SEED.checkAtRiskMain))!.state).toBe("CLOSED");
    expect((await texts(student)).some((text) => text.startsWith("Rafi Demo was rejected"))).toBe(true);
    expect((await texts(rafi)).some((text) => text.startsWith("You were rejected"))).toBe(true);
  });

  it("asks again when the time, extra time or centre changes, but not for a new room", async () => {
    const [paper] = await db.select().from(papers).where(eq(papers.id, SEED.paperReady));
    const form = paperToForm(paper!);
    const approvals = async () => (await getNominations(db, student, SEED.paperReady))!.live.map(({ approval, reason }) => [approval, reason]);
    await updatePaper(db, student, SEED.paperReady, { ...form, room: "9" });
    expect((await approvals()).every(([approval]) => approval === "APPROVED")).toBe(true);
    await updatePaper(db, student, SEED.paperReady, { ...form, room: "9", extraMinutes: "60" });
    expect(await approvals()).toEqual([["PENDING", null], ["PENDING", null]]);
  });
});

describe("two-sided check (M5)", () => {
  const id = SEED.checkReadyStandby;

  it("never gives one side the other's answers, before both send or after a mismatch (T3)", async () => {
    expect(await sendAnswers(db, mitu, id, { ...right, startTime: "14:00", room: "Secret 7" }, NOW)).toEqual({ ok: true, outcome: "WAITING" });
    const before = await getCheck(db, student, id);
    expect(before).toMatchObject({ mine: {}, sent: { me: false, other: true } });
    expect(JSON.stringify(before)).not.toMatch(/14:00|Secret 7/);

    expect(await sendAnswers(db, student, id, right, NOW)).toEqual({ ok: true, outcome: "MISMATCH" });
    const after = await getCheck(db, student, id);
    expect(after!.differences.map(({ field }) => field)).toEqual(["startTime", "room"]);
    expect(after!.editable).toEqual(["startTime", "room"]);
    expect(JSON.stringify(after)).not.toMatch(/14:00|Secret 7/);
    for (const person of [student, mitu]) expect((await texts(person)).some((text) => text.includes("do not agree"))).toBe(true);

    // One new answer must not hint whether it now agrees.
    await sendAnswers(db, mitu, id, { startTime: "10:00", room: "204" }, NOW);
    expect((await getCheck(db, student, id))!.differences).toEqual([]);
  });

  it("is found only by its own student and scribe", async () => {
    for (const person of [otherStudent, rafi, officer, coordinator]) {
      expect(await getCheck(db, person, id)).toBeNull();
      expect(await sendAnswers(db, person, id, right, NOW)).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await confirmCheck(db, person, id, NOW)).toEqual({ ok: false, error: "NOT_FOUND" });
    }
    expect(await getCheck(db, student, "not-an-id")).toBeNull();
  });

  it("refuses bad answers and names them", async () => {
    const bad = { date: "2027-02-31", startTime: "25:00", centre: SEED.centreDoyel, room: " ", meetingPoint: "main-gate" };
    expect(await sendAnswers(db, student, id, bad, NOW)).toEqual({
      ok: false, error: "INVALID", fields: ["date", "startTime", "room", "meetingPoint"],
    });
  });

  it("blocks a shared mistake (T12)", async () => {
    await agree(id, mitu, { ...right, startTime: "14:00" });
    expect((await getCheck(db, student, id))!.differences).toEqual([{ field: "startTime", kind: "BOTH_DIFFER_FROM_PAPER" }]);
    expect(await confirmCheck(db, student, id, NOW)).toEqual({ ok: false, error: "NOT_MATCHED" });
  });

  it("clears both confirmations when an answer changes, and keeps them when nothing does (T4)", async () => {
    const ready = SEED.checkReadyMain;
    const saved = () => db.select().from(confirmations).where(eq(confirmations.checkId, ready));
    await sendAnswers(db, rafi, ready, right, NOW);
    expect(await saved()).toHaveLength(2);
    expect(await sendAnswers(db, rafi, ready, { ...right, room: "205" }, NOW)).toEqual({ ok: true, outcome: "MISMATCH" });
    expect(await saved()).toEqual([]);
    expect((await texts(student)).some((text) => text.includes("both confirmations were cancelled"))).toBe(true);
    expect((await status(SEED.paperReady)).status).toBe("AT_RISK");
  });

  it("handles both people sending, then confirming, at the same moment", async () => {
    await Promise.all([sendAnswers(db, student, id, right, NOW), sendAnswers(db, mitu, id, right, NOW)]);
    expect((await getCheck(db, student, id))!.state).toBe("MATCHED");
    await Promise.all([confirmCheck(db, student, id, NOW), confirmCheck(db, mitu, id, NOW)]);
    expect((await getCheck(db, student, id))!.state).toBe("CONFIRMED");
  });

  it("points a closed check to the new version", async () => {
    const [paper] = await db.select().from(papers).where(eq(papers.id, SEED.paperReady));
    await updatePaper(db, student, SEED.paperReady, { ...paperToForm(paper!), room: "9" });
    const old = await getCheck(db, rafi, SEED.checkReadyMain);
    expect(old!.state).toBe("CLOSED");
    expect(await getCheck(db, rafi, old!.currentId!)).toMatchObject({ state: "OPEN", mine: {} });
    expect(await sendAnswers(db, rafi, SEED.checkReadyMain, right, NOW)).toEqual({ ok: false, error: "CLOSED" });
  });
});

describe("absence and takeover (M8)", () => {
  it("withdraws from one paper only and tells the student and the centre", async () => {
    expect(await reportAbsence(db, mitu, SEED.nominationReadyMain)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await reportAbsence(db, rafi, SEED.nominationReadyMain)).toEqual({ ok: true });
    expect(await reportAbsence(db, rafi, SEED.nominationReadyMain)).toEqual({ ok: false, error: "ALREADY_ANSWERED" });
    const [other] = await db.select().from(nominations).where(eq(nominations.id, SEED.nominationAtRiskMain));
    expect(other!.response).toBe("ACCEPTED");
    expect(await status(SEED.paperReady)).toMatchObject({ status: "NO_SCRIBE", steps: [{ code: "ACTIVATE_STANDBY" }] });
    expect(await texts(coordinator)).toEqual(["Rafi Demo, the main scribe for Bangla First Paper, cannot come."]);
    expect(await texts(doyel)).toEqual([]);
    expect((await texts(student)).filter((text) => text.includes("cannot come") || text.includes("has no scribe"))).toHaveLength(2);
  });

  it("lets the standby take over only when approved, and Ready needs their confirmed check (T6, T11)", async () => {
    expect(await activateStandby(db, student, SEED.paperReady, NOW)).toBe("NOT_ALLOWED"); // the main scribe is still coming
    await reportAbsence(db, rafi, SEED.nominationReadyMain);
    const standby = eq(nominations.id, SEED.nominationReadyStandby);
    await db.update(nominations).set({ approval: "PENDING" }).where(standby);
    expect(await activateStandby(db, student, SEED.paperReady, NOW)).toBe("NOT_ALLOWED");
    await db.update(nominations).set({ approval: "APPROVED" }).where(standby);
    expect(await activateStandby(db, otherStudent, SEED.paperReady, NOW)).toBe("NOT_FOUND");

    expect(await activateStandby(db, student, SEED.paperReady, NOW)).toBe("OK");
    expect((await status(SEED.paperReady)).status).toBe("AT_RISK");
    await agree(SEED.checkReadyStandby, mitu);
    for (const person of [student, mitu]) await confirmCheck(db, person, SEED.checkReadyStandby, NOW);
    expect(await status(SEED.paperReady)).toMatchObject({ status: "READY", noBackup: true });
    expect((await getNominations(db, student, SEED.paperReady))!.openPlaces).toEqual([]);
  });
});

describe("coordinator roster (M9)", () => {
  const today = dhakaDate(NOW);

  it("shows only the coordinator's own centre and day, problems first (T15)", async () => {
    expect((await getRoster(db, coordinator, today)).map(({ studentName }) => studentName)).toEqual(["Joy Sample", "Tara Demo"]);
    expect(await getRoster(db, doyel, today)).toEqual([]);
    expect(await getRoster(db, student, today)).toEqual([]);
    const main = SEED.nominationReadyMain;
    expect(await recordArrival(db, doyel, main, { time: "09:25", idChecked: true }, NOW)).toEqual({ ok: false, error: "NOT_FOUND" });
  });

  it("records arrival for the scribe who is due, and the student sees it", async () => {
    const main = SEED.nominationReadyMain;
    expect(await recordArrival(db, coordinator, main, { time: "", idChecked: true }, NOW)).toEqual({ ok: false, error: "BAD_TIME" });
    const before = new Date(NOW.getTime() - DAY_MS);
    expect(await recordArrival(db, coordinator, main, { time: "09:25", idChecked: true }, before)).toEqual({ ok: false, error: "NOT_ALLOWED" });
    expect(await recordArrival(db, coordinator, SEED.nominationReadyStandby, { time: "09:25", idChecked: true }, NOW)).toEqual({
      ok: false, error: "NOT_ALLOWED",
    });
    for (const idChecked of [false, true]) expect(await recordArrival(db, coordinator, main, { time: "09:25", idChecked }, NOW)).toEqual({ ok: true });
    const row = (await getNominations(db, student, SEED.paperReady))!.live.find(({ id }) => id === main);
    expect(row!.arrival).toMatchObject({ idChecked: true });
  });
});

it("opens one live check for each accepted scribe", async () => {
  await replyToInvitation(db, mitu, SEED.nominationAtRiskStandby, "ACCEPTED");
  const live = await db.select().from(checks).where(and(eq(checks.nominationId, SEED.nominationAtRiskStandby), eq(checks.state, "OPEN")));
  expect(live).toHaveLength(1);
});
