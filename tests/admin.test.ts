import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import { centres, papers } from "@/db/schema";
import { SEED } from "@/db/seed";
import { parseHours } from "@/domain/journey";
import { dhakaDate } from "@/domain/time";
import { listFullCentres, listPeople, resetDemo, saveCentre, saveClassLimit } from "@/server/admin";
import { type SessionUser, findUser } from "@/server/auth";
import { getFlags } from "@/server/flags";
import { getSettings } from "@/server/settings";
import { NOW, createTestDb } from "./test-db";

let db: Db;
let admin: SessionUser, officer: SessionUser;
vi.mock("@/db", async (original) => ({ ...(await original<typeof import("@/db")>()), getDb: () => db }));
beforeEach(async () => {
  db = await createTestDb();
  admin = (await findUser(db, SEED.admin))!;
  officer = (await findUser(db, SEED.officer))!;
});
afterEach(() => vi.unstubAllEnvs());

describe("admin (M14)", () => {
  const centre = { name: "Padma Demo Centre", city: "Dhaka", office: "Room 1", points: "Gate 1\n\n Gate 2 \nGate 1" };
  const shapla = async () => (await db.select().from(centres).where(eq(centres.id, SEED.centreShapla)))[0]!;

  it("is closed to every other role", async () => {
    expect(await listPeople(db, officer)).toEqual([]);
    expect(await listFullCentres(db, officer)).toEqual([]);
    expect(await saveClassLimit(db, officer, "9")).toBe("NOT_FOUND");
    expect(await saveCentre(db, officer, null, centre)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await resetDemo(db, officer, NOW)).toBe(false);
  });

  it("changes the class limit that warnings use", async () => {
    const flag = async () => (await getFlags(db, [{ paperId: SEED.paperNoScribe, scribeId: SEED.seniorScribe }]))[0]!.classFlag;
    expect(await flag()).toBe("ABOVE_LIMIT");
    expect(await saveClassLimit(db, admin, " 9 ")).toBe("OK");
    expect((await getSettings(db)).sscClassLimit).toBe(9);
    expect(await flag()).toBe("WITHIN_LIMIT");
    for (const bad of ["", "0", "13", "8.5", "eight"]) expect(await saveClassLimit(db, admin, bad)).toBe("INVALID");
  });

  it("adds a centre, with each meeting point once", async () => {
    expect(await saveCentre(db, admin, null, centre)).toEqual({ ok: true });
    const added = (await listFullCentres(db, admin)).find(({ name }) => name === centre.name)!;
    expect(added.meetingPoints.map(({ name }) => name)).toEqual(["Gate 1", "Gate 2"]);
    expect(await saveCentre(db, admin, null, { name: "", city: "Dhaka", office: "", points: " \n" })).toEqual({ ok: false, error: "INVALID", fields: ["name", "points"] });
  });

  it("keeps the ids of meeting points, and refuses to remove one that a plan uses", async () => {
    const before = await shapla();
    const input = { name: "Shapla New Name", city: before.city, office: "", points: "Main gate\nCanteen" };
    expect(await saveCentre(db, admin, before.id, input)).toEqual({ ok: true });
    expect((await shapla()).meetingPoints[0]).toEqual({ id: "main-gate", name: "Main gate" });
    expect(await saveCentre(db, admin, before.id, { ...input, points: "Canteen" })).toEqual({ ok: false, error: "POINT_IN_USE", point: "Main gate" });
    expect((await shapla()).meetingPoints).toHaveLength(2);
    expect(await saveCentre(db, admin, SEED.student, input)).toEqual({ ok: false, error: "NOT_FOUND" });
  });

  it("puts everything back, and keeps people logged in", async () => {
    await saveCentre(db, admin, null, centre);
    await saveClassLimit(db, admin, "10");
    expect(await resetDemo(db, admin, NOW)).toBe(true);
    expect(await listFullCentres(db, admin)).toHaveLength(2);
    expect((await getSettings(db)).sscClassLimit).toBe(8);
    expect(await findUser(db, admin.id)).toMatchObject({ role: "ADMIN" });
  });
});

describe("nightly reset", () => {
  const SECRET = "a-long-enough-cron-secret";
  const call = async (authorization?: string) => {
    const { GET } = await import("@/app/api/cron/reset/route");
    return GET(new Request("http://localhost/api/cron/reset", { headers: authorization ? { authorization } : {} }));
  };

  it("runs only with the secret, and dates the papers from today", async () => {
    vi.stubEnv("CRON_SECRET", `${SECRET}\r\n`); // A pasted line break must not matter.
    for (const wrong of [undefined, "Bearer", "Bearer nope", SECRET]) expect((await call(wrong)).status).toBe(401);
    expect((await call(`Bearer ${SECRET}`)).status).toBe(200);
    const [paper] = await db.select().from(papers).where(eq(papers.id, SEED.paperReady));
    expect(dhakaDate(paper!.startsAt)).toBe(dhakaDate(new Date()));
  });

  it.each(["", "short"])("stays closed when the secret is '%s'", async (secret) => {
    vi.stubEnv("CRON_SECRET", secret);
    expect((await call(`Bearer ${secret}`)).status).toBe(401);
  });
});

it("reads typed hours", () => {
  expect(["0", "7", " 2.5 ", "200"].map(parseHours)).toEqual([0, 7, 2.5, 200]);
  expect(["", "-1", "201", "abc", "1e2", "2,5"].map(parseHours)).toEqual([null, null, null, null, null, null]);
});
