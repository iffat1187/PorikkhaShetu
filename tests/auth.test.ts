import { count } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { DEMO_ACCOUNTS } from "@/db/demo-accounts";
import { nominations, papers, users } from "@/db/schema";
import { SEED, seedDemo } from "@/db/seed";
import { dhakaDate } from "@/domain/time";
import { FAILURE_WINDOW_MS, MAX_FAILURES, findUser, login, MAX_FAILURES_PER_ADDRESS, endSessionById, findSessionUser } from "@/server/auth";
import { readSession, signSession } from "@/server/token";
import { NOW, createTestDb } from "./test-db";

const SECRET = "test-secret-that-is-at-least-32-characters";
let db: Db;
beforeAll(async () => {
  db = await createTestDb();
});

describe("login", () => {
  it.each(DEMO_ACCOUNTS)("lets $email in with the right role", async ({ email, password, role }) => {
    const result = await login(db, { email, password, addressHash: "a" }, NOW);
    expect(result).toMatchObject({ ok: true, user: { role } });
    expect(JSON.stringify(result)).not.toContain("$2b$");
  });

  it("gives the same answer for a wrong password, an unknown email and an account without login", async () => {
    for (const email of ["student@demo.test", "nobody@demo.test", "joy@sample.test"]) {
      expect(await login(db, { email, password: "!", addressHash: "b" }, NOW)).toEqual({ ok: false, error: "INVALID" });
    }
  });

  it("blocks after five failures, only for that address, and only for a while", async () => {
    const good = { email: "officer@demo.test", password: "Officer#2026" };
    for (let i = 0; i < MAX_FAILURES; i++) await login(db, { ...good, password: "wrong", addressHash: "c" }, NOW);
    expect(await login(db, { ...good, addressHash: "c" }, NOW)).toEqual({ ok: false, error: "TOO_MANY" });
    expect(await login(db, { ...good, addressHash: "d" }, NOW)).toMatchObject({ ok: true });
    const later = new Date(NOW.getTime() + FAILURE_WINDOW_MS + 1);
    expect(await login(db, { ...good, addressHash: "c" }, later)).toMatchObject({ ok: true });
  });
});

it("stops one address that tries many emails", async () => {
  const bad = (i: number) => login(db, { email: `person${i}@demo.test`, password: "Common1", addressHash: "spray" }, NOW);
  for (let i = 0; i < MAX_FAILURES_PER_ADDRESS; i++) expect(await bad(i)).toEqual({ ok: false, error: "INVALID" });
  expect(await bad(99)).toEqual({ ok: false, error: "TOO_MANY" });
}, 30_000);

describe("session token", () => {
  it("accepts its own token and rejects forged or damaged ones", async () => {
    const token = await signSession(SEED.student, SECRET);
    expect(await readSession(token, SECRET)).toMatchObject({ userId: SEED.student });
    expect(await readSession(token, `${SECRET}-other`)).toBeNull();
    expect(await readSession(`${token.slice(0, -3)}abc`, SECRET)).toBeNull();
    expect(await readSession(undefined, SECRET)).toBeNull();
  });

  it("stops working after logout, even as a copy, while the person's other sessions go on", async () => {
    const [one, two] = await Promise.all([1, 2].map(async () => (await readSession(await signSession(SEED.student, SECRET), SECRET))!));
    expect(await findSessionUser(db, one!)).toMatchObject({ id: SEED.student });
    await endSessionById(db, one!, new Date());
    expect(await findSessionUser(db, one!)).toBeNull();
    expect(await findSessionUser(db, two!)).toMatchObject({ id: SEED.student });
  });

  it("finds no account for an unknown id", async () => {
    expect(await findUser(db, "00000000-0000-4000-8000-999999999999")).toBeNull();
  });
});

describe("demo data and database rules", () => {
  it("can be reset again and again, always with a paper today", async () => {
    const before = await db.select({ total: count() }).from(users);
    const later = new Date("2027-02-20T20:00:00Z"); // already the 21st in Dhaka
    await seedDemo(db, later);
    expect(await db.select({ total: count() }).from(users)).toEqual(before);
    const dates = (await db.select().from(papers)).map((paper) => dhakaDate(paper.startsAt));
    expect(dates).toContain("2027-02-21");
  });

  it("refuses a second live main scribe for the same paper", async () => {
    await expect(
      db.insert(nominations).values({ paperId: SEED.paperReady, scribeId: SEED.spareScribe, kind: "MAIN" }),
    ).rejects.toThrow();
  });

  it("refuses the same scribe in both places", async () => {
    await db.insert(nominations).values({ paperId: SEED.paperNoScribe, scribeId: SEED.spareScribe, kind: "MAIN" });
    await expect(
      db.insert(nominations).values({ paperId: SEED.paperNoScribe, scribeId: SEED.spareScribe, kind: "STANDBY" }),
    ).rejects.toThrow();
  });
});
