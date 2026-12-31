import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { checkAnswers, checks, nominations, notifications, papers, settings, studentProfiles } from "@/db/schema";
import { SEED } from "@/db/seed";
import { addDays, dhakaDate, dhakaTime, fromDhaka } from "@/domain/time";
import type { SessionUser } from "@/server/auth";
import { findUser } from "@/server/auth";
import { getFlags } from "@/server/flags";
import { getNominations, listScribeOptions, nominate } from "@/server/nominations";
import { getPaperStatuses } from "@/server/paper-status";
import { MAX_PAPERS, createPaper, deletePaper, getPaper, listPapers, overlappingPapers, paperToForm, updatePaper } from "@/server/papers";
import { getSettings } from "@/server/settings";
import { NOW, createTestDb } from "./test-db";
import { en } from "@/i18n/en";
import { readNotice } from "@/i18n/message";

let db: Db;
let student: SessionUser;
beforeEach(async () => {
  db = await createTestDb();
  student = (await findUser(db, SEED.student))!;
});

const day = addDays(dhakaDate(NOW), 20);
const form = { subject: "Physics", date: day, start: "10:00", end: "12:00", centreId: SEED.centreShapla as string, room: "3", extraMinutes: "30" };
const noticesFor = async (userId: string) =>
  (await db.select().from(notifications).where(eq(notifications.userId, userId))).map(({ text }) => readNotice(text, en));
const savedPaper = async (id: string) => paperToForm((await getPaper(db, student, id))!);

describe("papers (M2)", () => {
  it("saves a paper in Bangladesh time", async () => {
    const result = await createPaper(db, student, form);
    if (!result.ok) throw new Error("not saved");
    const paper = (await getPaper(db, student, result.id))!;
    expect(paper.startsAt).toEqual(fromDhaka(day, "10:00"));
    expect(dhakaTime(paper.endsAt)).toBe("12:00");
    expect(await savedPaper(result.id)).toEqual(form);
  });

  it.each([
    [{ subject: "  " }, { subject: "INVALID" }],
    [{ date: "2027-02-31" }, { date: "INVALID" }],
    [{ date: "" }, { date: "INVALID" }],
    [{ start: "25:00" }, { start: "INVALID" }],
    [{ end: "10:00" }, { end: "END_BEFORE_START" }],
    [{ end: "09:00", room: "" }, { end: "END_BEFORE_START", room: "INVALID" }],
    [{ extraMinutes: "181" }, { extraMinutes: "INVALID" }],
    [{ extraMinutes: "-1" }, { extraMinutes: "INVALID" }],
    [{ extraMinutes: "1.5" }, { extraMinutes: "INVALID" }],
    [{ extraMinutes: "" }, { extraMinutes: "INVALID" }],
    [{ centreId: "nowhere" }, { centreId: "INVALID" }],
    [{ centreId: SEED.student }, { centreId: "INVALID" }],
  ])("refuses %o", async (change, fields) => {
    expect(await createPaper(db, student, { ...form, ...change })).toEqual({ ok: false, error: "INVALID", fields });
  });

  it.each(["0", "180"])("allows %s extra minutes", async (extraMinutes) => {
    expect((await createPaper(db, student, { ...form, extraMinutes })).ok).toBe(true);
  });

  it("stops at the limit, so one account cannot fill the database", async () => {
    const row = { studentId: student.id, subject: "Copy", startsAt: fromDhaka(day, "10:00"), endsAt: fromDhaka(day, "12:00"), extraMinutes: 0, centreId: SEED.centreShapla, room: "1" };
    await db.insert(papers).values(Array.from({ length: MAX_PAPERS - 3 }, () => row));
    expect(await createPaper(db, student, form)).toEqual({ ok: false, error: "TOO_MANY" });
  });

  it("keeps a student out of another student's paper (T10)", async () => {
    const other = SEED.otherPaperToday;
    expect(await getPaper(db, student, other)).toBeNull();
    expect(await getNominations(db, student, other)).toBeNull();
    expect(await listScribeOptions(db, student, other)).toEqual([]);
    expect(await updatePaper(db, student, other, form)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await nominate(db, student, other, { MAIN: SEED.scribeMain })).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await deletePaper(db, student, other)).toBe(false);
    expect((await listPapers(db, student)).map(({ id }) => id)).not.toContain(other);
    expect(await getPaper(db, student, "not-an-id")).toBeNull();
  });

  it("keeps other roles out of papers", async () => {
    const scribe = (await findUser(db, SEED.scribeMain))!;
    expect(await getPaper(db, scribe, SEED.paperReady)).toBeNull();
    expect(await createPaper(db, scribe, form)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await deletePaper(db, scribe, SEED.paperReady)).toBe(false);
  });

  it.each([
    ["time", { start: "09:00" }],
    ["date", { date: day }],
    ["centre", { centreId: SEED.centreDoyel as string }],
    ["room", { room: "999" }],
  ])("restarts the check when the %s changes, with empty answers (T5)", async (_name, change) => {
    const result = await updatePaper(db, student, SEED.paperReady, { ...(await savedPaper(SEED.paperReady)), ...change });
    expect(result).toMatchObject({ ok: true, restarted: 2 });

    const versions = await db.select().from(checks).where(eq(checks.nominationId, SEED.nominationReadyMain)).orderBy(checks.version);
    expect(versions).toMatchObject([
      { version: 1, state: "CLOSED" },
      { version: 2, state: "OPEN", studentSubmittedAt: null, scribeSubmittedAt: null, reopenedFields: [] },
    ]);
    expect(await db.select().from(checkAnswers).where(eq(checkAnswers.checkId, versions[1]!.id))).toEqual([]);
    expect((await getPaperStatuses(db, [SEED.paperReady])).get(SEED.paperReady)?.status).toBe("AT_RISK");
    for (const person of [SEED.student, SEED.scribeMain, SEED.scribeStandby]) {
      expect((await noticesFor(person)).some((text) => text.includes("Bangla First Paper") && text.includes("starts again"))).toBe(true);
    }
  });

  it("does not restart the check for new extra minutes, but works the clash out again (FR-2.5)", async () => {
    const id = SEED.paperNoScribe;
    const clash = async () => (await getFlags(db, [{ paperId: id, scribeId: SEED.scribeMain }]))[0]!.clash;
    expect(await clash()).toBe(true);
    await updatePaper(db, student, id, { ...(await savedPaper(id)), extraMinutes: "15" });
    expect(await clash()).toBe(false); // The class starts at 12:15, exactly when the window ends.

    const result = await updatePaper(db, student, SEED.paperReady, { ...(await savedPaper(SEED.paperReady)), extraMinutes: "60" });
    expect(result).toMatchObject({ ok: true, restarted: 0 });
    // The check stands, but the officer approved the scribe for a shorter time.
    expect((await getPaperStatuses(db, [SEED.paperReady])).get(SEED.paperReady)!.steps.map(({ code }) => code)).toEqual(["APPROVE_SCRIBE", "APPROVE_STANDBY"]);
  });

  it("finds overlaps between the student's own papers (FR-2.6)", async () => {
    // Bangla ends at 12:00 plus 30 minutes. This one starts at 12:45, but reporting time is 12:15.
    const today = dhakaDate(NOW);
    await createPaper(db, student, { ...form, date: today, start: "12:45", end: "13:45" });
    const all = await listPapers(db, student);
    const names = (subject: string) => overlappingPapers(all.find((p) => p.subject === subject)!, all, 30).map((p) => p.subject);
    expect(names("Physics")).toEqual(["Bangla First Paper"]);
    expect(names("Bangla First Paper")).toEqual(["Physics"]);
    expect(names("Mathematics")).toEqual([]);
  });

  it("deletes a paper, tells its scribes and leaves no broken links", async () => {
    expect(await deletePaper(db, student, SEED.paperReady)).toBe(true);
    expect(await getPaper(db, student, SEED.paperReady)).toBeNull();
    for (const scribe of [SEED.scribeMain, SEED.scribeStandby]) {
      expect((await noticesFor(scribe)).some((text) => text.includes("was deleted"))).toBe(true);
    }
    const links = await db.select({ link: notifications.link }).from(notifications);
    expect(links.some(({ link }) => link?.includes(SEED.paperReady))).toBe(false);
    expect(await deletePaper(db, student, SEED.paperReady)).toBe(false);
  });
});

describe("nominations (M3)", () => {
  const paperId = SEED.paperNoScribe;

  it("invites a main scribe and a standby, once each", async () => {
    expect(await nominate(db, student, paperId, { MAIN: SEED.scribeMain, STANDBY: SEED.scribeStandby })).toEqual({ ok: true });
    const board = (await getNominations(db, student, paperId))!;
    expect(board.live.map(({ kind, scribeName }) => [kind, scribeName])).toEqual([["MAIN", "Rafi Demo"], ["STANDBY", "Mitu Demo"]]);
    expect(board.openPlaces).toEqual([]);
    expect(await noticesFor(SEED.scribeMain)).toEqual(["You are invited to be the main scribe for Mathematics."]);
    expect(await nominate(db, student, paperId, { MAIN: SEED.spareScribe })).toMatchObject({ error: "PLACE_TAKEN" });
  });

  it("lets only one of two submits at the same moment through", async () => {
    const tries = await Promise.all([1, 2].map(() => nominate(db, student, paperId, { MAIN: SEED.scribeMain })));
    expect(tries.filter(({ ok }) => ok)).toHaveLength(1);
  });

  it("refuses an empty choice, the same person twice and people who are not scribes", async () => {
    expect(await nominate(db, student, paperId, { MAIN: "", STANDBY: "" })).toMatchObject({ error: "NONE_CHOSEN" });
    expect(await nominate(db, student, paperId, { MAIN: SEED.scribeMain, STANDBY: SEED.scribeMain })).toMatchObject({ error: "SAME_SCRIBE" });
    for (const nobody of [SEED.officer, "not-an-id"]) {
      expect(await nominate(db, student, paperId, { MAIN: nobody })).toMatchObject({ error: "UNKNOWN_SCRIBE", kind: "MAIN" });
    }
    await nominate(db, student, paperId, { MAIN: SEED.scribeMain });
    expect(await nominate(db, student, paperId, { STANDBY: SEED.scribeMain })).toMatchObject({ error: "ALREADY_ON_PAPER" });
  });

  it("warns an SSC student about a Class 9 scribe and still lets them continue (T13)", async () => {
    const options = await listScribeOptions(db, student, paperId);
    expect(options.find(({ id }) => id === SEED.seniorScribe)?.flags).toMatchObject({ classFlag: "ABOVE_LIMIT", scribeClass: 9 });
    expect(options.find(({ id }) => id === SEED.spareScribe)?.flags).toMatchObject({ classFlag: "WITHIN_LIMIT", clash: false });
    expect(await nominate(db, student, paperId, { MAIN: SEED.seniorScribe })).toEqual({ ok: true });
  });

  it("says no limit is set for HSC", async () => {
    await db.update(studentProfiles).set({ level: "HSC" }).where(eq(studentProfiles.userId, SEED.student));
    expect((await getFlags(db, [{ paperId, scribeId: SEED.seniorScribe }]))[0]!.classFlag).toBe("NO_LIMIT_SET");
  });

  it("tells the student that a clash exists, never what it is (FR-3.4)", async () => {
    const options = await listScribeOptions(db, student, paperId);
    expect(options.find(({ id }) => id === SEED.scribeMain)?.flags.clash).toBe(true);
    expect(JSON.stringify(options)).not.toContain("Science class");
  });

  it("counts another accepted paper as a clash, but not the paper itself", async () => {
    const same = await createPaper(db, student, { ...form, date: dhakaDate(NOW), start: "11:00", end: "13:00" });
    if (!same.ok) throw new Error("not saved");
    const [other, itself] = await getFlags(db, [
      { paperId: same.id, scribeId: SEED.scribeMain },
      { paperId: SEED.paperReady, scribeId: SEED.scribeMain },
    ]);
    expect(other!.clash).toBe(true);
    expect(itself!.clash).toBe(false);
  });

  it.each([
    ["declined", { response: "DECLINED" }],
    ["withdrawn", { response: "WITHDRAWN" }],
    ["rejected", { approval: "REJECTED", reason: "Class is above the limit." }],
  ] as const)("opens the place again after a nomination is %s and keeps the record (FR-3.5)", async (_name, change) => {
    await nominate(db, student, paperId, { MAIN: SEED.scribeMain });
    await db.update(nominations).set(change).where(and(eq(nominations.paperId, paperId), eq(nominations.scribeId, SEED.scribeMain)));
    const board = (await getNominations(db, student, paperId))!;
    expect(board.history).toHaveLength(1);
    expect(board.openPlaces).toEqual(["MAIN", "STANDBY"]);
    expect(await nominate(db, student, paperId, { MAIN: SEED.spareScribe })).toEqual({ ok: true });
  });

  it("offers no new nominations once a standby has taken over", async () => {
    await db.update(nominations).set({ response: "WITHDRAWN" }).where(eq(nominations.id, SEED.nominationReadyMain));
    await db.update(nominations).set({ activatedAt: NOW }).where(eq(nominations.id, SEED.nominationReadyStandby));
    expect((await getNominations(db, student, SEED.paperReady))!.openPlaces).toEqual([]);
  });
});

describe("shared functions", () => {
  it("falls back to the default settings", async () => {
    await db.delete(settings).where(eq(settings.key, "sscClassLimit"));
    await db.update(settings).set({ value: "soon" }).where(eq(settings.key, "reportingMinutes"));
    expect(await getSettings(db)).toEqual({ sscClassLimit: 8, reportingMinutes: 30 });
  });

  it("works out the seeded statuses", async () => {
    const ids = [SEED.paperReady, SEED.paperAtRisk, SEED.paperNoScribe];
    const statuses = await getPaperStatuses(db, ids);
    expect(ids.map((id) => statuses.get(id)?.status)).toEqual(["READY", "AT_RISK", "NO_SCRIBE"]);
    expect(await db.select().from(papers)).toHaveLength(5);
  });
});
