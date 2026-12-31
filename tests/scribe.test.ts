import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { busyBlocks, checks, nominations, notifications } from "@/db/schema";
import { SEED } from "@/db/seed";
import { fromDhaka } from "@/domain/time";
import { en } from "@/i18n/en";
import { formatDate, formatTime, formatWindow } from "@/i18n/format";
import { type SessionUser, findUser } from "@/server/auth";
import { nominate } from "@/server/nominations";
import { countUnread, listNotifications, markAllRead, markRead, notify } from "@/server/notify";
import { addBusyBlock, getInvitations, listBusyBlocks, removeBusyBlock, replyToInvitation } from "@/server/scribe";
import { NOW, createTestDb } from "./test-db";

let db: Db;
let student: SessionUser;
let rafi: SessionUser;
let mitu: SessionUser;
beforeEach(async () => {
  db = await createTestDb();
  [student, rafi, mitu] = (await Promise.all([SEED.student, SEED.scribeMain, SEED.scribeStandby].map((id) => findUser(db, id)))) as [
    SessionUser, SessionUser, SessionUser,
  ];
});

const invited = SEED.nominationAtRiskStandby;
const checksOf = (id: string) => db.select().from(checks).where(eq(checks.nominationId, id));

describe("invitations (M4)", () => {
  it("shows the full attendance window and warns about the 12:15 class before accepting (T7)", async () => {
    await nominate(db, student, SEED.paperNoScribe, { MAIN: SEED.scribeMain });
    const [invitation] = (await getInvitations(db, rafi)).toAnswer;
    expect(invitation).toMatchObject({ subject: "Mathematics", kind: "MAIN", centre: "Shapla Demo Centre, Chattogram" });
    expect(formatWindow(invitation!.window, en.dates)).toBe("Sunday 24 January 2027, 9:30 am to 12:30 pm");
    expect(invitation!.clashes.map(({ label }) => label)).toEqual(["Science class"]);
  });

  it("opens the check when the scribe accepts, and tells the student", async () => {
    expect(await replyToInvitation(db, mitu, invited, "ACCEPTED")).toEqual({ ok: true });
    expect(await checksOf(invited)).toMatchObject([{ version: 1, state: "OPEN" }]);
    expect((await listNotifications(db, student)).map(({ text }) => text)).toContain(
      "Mitu Demo accepted to be your standby scribe for English First Paper.",
    );
  });

  it("opens no check when the scribe declines, and tells the student", async () => {
    expect(await replyToInvitation(db, mitu, invited, "DECLINED")).toEqual({ ok: true });
    expect(await checksOf(invited)).toEqual([]);
    expect((await listNotifications(db, student)).some(({ text }) => text.includes("declined"))).toBe(true);
    expect((await getInvitations(db, mitu)).history).toHaveLength(1);
  });

  it("takes only the first of two answers", async () => {
    const replies = await Promise.all([replyToInvitation(db, mitu, invited, "ACCEPTED"), replyToInvitation(db, mitu, invited, "DECLINED")]);
    expect(replies.filter(({ ok }) => ok)).toHaveLength(1);
    expect(await replyToInvitation(db, mitu, invited, "DECLINED")).toEqual({ ok: false, error: "ALREADY_ANSWERED" });
  });

  it("refuses an answer from anyone else, and after a rejection", async () => {
    for (const person of [rafi, student]) {
      expect(await replyToInvitation(db, person, invited, "ACCEPTED")).toEqual({ ok: false, error: "NOT_FOUND" });
    }
    expect(await replyToInvitation(db, mitu, "not-an-id", "ACCEPTED")).toEqual({ ok: false, error: "NOT_FOUND" });
    await db.update(nominations).set({ approval: "REJECTED", reason: "No." }).where(eq(nominations.id, invited));
    expect(await replyToInvitation(db, mitu, invited, "ACCEPTED")).toEqual({ ok: false, error: "ALREADY_ANSWERED" });
  });
});

describe("busy times (M4)", () => {
  const block = { label: "Tutoring", date: "2027-01-20", start: "09:00", end: "10:00" };

  it("adds a block and removes only the scribe's own", async () => {
    expect(await addBusyBlock(db, rafi, block)).toEqual({ ok: true });
    const added = (await listBusyBlocks(db, rafi)).find(({ label }) => label === "Tutoring")!;
    expect(added.startsAt).toEqual(fromDhaka("2027-01-20", "09:00"));
    expect(await removeBusyBlock(db, mitu, added.id)).toBe(false);
    expect(await removeBusyBlock(db, rafi, added.id)).toBe(true);
    expect((await db.select().from(busyBlocks)).map(({ label }) => label)).not.toContain("Tutoring");
  });

  it("refuses bad input and other roles", async () => {
    expect(await addBusyBlock(db, rafi, { ...block, label: "", end: "09:00" })).toEqual({
      ok: false, error: "INVALID", fields: { label: "INVALID", end: "END_BEFORE_START" },
    });
    expect(await addBusyBlock(db, student, block)).toEqual({ ok: false, error: "NOT_FOUND" });
  });
});

describe("notifications (M11)", () => {
  it("lists only the user's own, newest first, and counts the unread ones", async () => {
    db = await createTestDb(new Date()); // New notices are saved with the real time.
    await notify(db, [{ userId: student.id, text: "Later" }, { userId: student.id, text: "Later" }]);
    const own = await listNotifications(db, student);
    expect(own.map(({ text }) => text)[0]).toBe("Later");
    expect(own).toHaveLength(2);
    expect(await countUnread(db, student)).toBe(2);

    expect(await markRead(db, rafi, own[0]!.id, NOW)).toBe(false);
    expect(await markRead(db, student, own[0]!.id, NOW)).toBe(true);
    expect(await countUnread(db, student)).toBe(1);
    await markAllRead(db, student, NOW);
    expect(await countUnread(db, student)).toBe(0);
    expect(
      await db.select().from(notifications).where(and(eq(notifications.userId, mitu.id), eq(notifications.readAt, NOW))),
    ).toEqual([]);
  });
});

describe("dates in words", () => {
  it("writes full dates in Bangladesh time", () => {
    const evening = new Date("2027-01-14T18:30:00Z"); // Already the 15th in Dhaka.
    expect(formatDate(evening, en.dates)).toBe("Friday 15 January 2027");
    expect(formatTime(evening, en.dates)).toBe("12:30 am");
    expect(formatTime(fromDhaka("2027-01-15", "12:05"), en.dates)).toBe("12:05 pm");
    expect(formatWindow({ start: fromDhaka("2027-01-15", "23:00"), end: fromDhaka("2027-01-16", "00:30") }, en.dates)).toBe(
      "Friday 15 January 2027, 11:00 pm to Saturday 16 January 2027, 12:30 am",
    );
  });
});
