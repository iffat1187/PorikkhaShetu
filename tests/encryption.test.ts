import { eq, sql } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectionOptions } from "@/db";
import { decrypt, emailIndex, encrypt, requireDataKey } from "@/db/crypto";
import * as schema from "@/db/schema";
import { SEED } from "@/db/seed";
import { findUser, login } from "@/server/auth";
import { decide } from "@/server/officer";
import { addBusyBlock } from "@/server/scribe";
import { NOW, createTestDb } from "./test-db";

afterEach(() => vi.unstubAllEnvs());

describe("encryption", () => {
  it("reads back what it wrote, and never writes the same thing twice", () => {
    const one = encrypt("তারা Demo", "name");
    expect(decrypt(one, "name")).toBe("তারা Demo");
    expect(encrypt("তারা Demo", "name")).not.toBe(one);
    expect(decrypt(encrypt("", "name"), "name")).toBe("");
  });

  it("refuses changed values, other columns, other keys and plain text", () => {
    const sealed = encrypt("Tara", "name");
    const middle = Math.floor(sealed.length / 2);
    const changed = sealed.slice(0, middle) + (sealed[middle] === "A" ? "B" : "A") + sealed.slice(middle + 1);
    expect(() => decrypt(changed, "name")).toThrow();
    expect(() => decrypt(sealed, "email")).toThrow();
    expect(() => decrypt("Tara", "name")).toThrow("not encrypted");
    vi.stubEnv("DATA_ENCRYPTION_KEY", "f".repeat(64));
    expect(() => decrypt(sealed, "name")).toThrow();
  });

  it("finds an email whatever its capitals, and only with the key", () => {
    const index = emailIndex("student@demo.test");
    expect(emailIndex(" Student@Demo.test ")).toBe(index);
    vi.stubEnv("DATA_ENCRYPTION_KEY", "f".repeat(64));
    expect(emailIndex("student@demo.test")).not.toBe(index);
  });

  it.each([undefined, "", "short", "z".repeat(64)])("stops early when the key is %s", (key) => {
    vi.stubEnv("DATA_ENCRYPTION_KEY", key);
    expect(requireDataKey).toThrow("DATA_ENCRYPTION_KEY");
  });
});

describe("what the database holds", () => {
  const tables = Object.values(schema).flatMap((item) => {
    try {
      return [getTableConfig(item as typeof schema.users)];
    } catch {
      return [];
    }
  });

  it("has no readable name, email, school, label, reason or notice in any table", async () => {
    const db = await createTestDb();
    const rafi = (await findUser(db, SEED.scribeMain))!;
    await addBusyBlock(db, rafi, { label: "Clinic visit", date: "2027-01-20", start: "09:00", end: "10:00" });
    await decide(db, (await findUser(db, SEED.officer))!, SEED.nominationAtRiskStandby, { decision: "APPROVED", reason: "School letter seen" }, NOW);
    await login(db, { email: "stranger@home.test", password: "x", addressHash: "a" }, NOW);

    expect(tables).toHaveLength(19);
    let everything = "";
    for (const { name } of tables) {
      const { rows } = (await db.execute(sql`select * from ${sql.identifier(name)}`)) as unknown as { rows: unknown[] };
      everything += JSON.stringify(rows);
    }
    expect(everything).toContain("v1.");
    expect(everything).not.toMatch(/Tara|Rafi|Mitu|Joy|Shuvo|Lima|(?<!office)@|School|Clinic|Science class|invited|confirmed the plan|Student#2026/);
    // The app itself still reads them.
    const [block] = await db.select().from(schema.busyBlocks).where(eq(schema.busyBlocks.scribeId, rafi.id));
    expect(block!.label).toMatch(/Science class|Clinic visit/);
  });

  it("keeps emails unique although they are encrypted", async () => {
    const db = await createTestDb();
    const copy = { role: "STUDENT", name: "Copy", email: "STUDENT@demo.test", emailHash: emailIndex("STUDENT@demo.test"), passwordHash: "!" } as const;
    await expect(db.insert(schema.users).values(copy)).rejects.toThrow();
  });

  it("shows nothing to any other database role, even one that may read the tables", async () => {
    const db = await createTestDb();
    await db.execute(sql`create role visitor`);
    await db.execute(sql`grant select on all tables in schema public to visitor`);
    await db.execute(sql`set role visitor`);
    for (const { name } of tables) {
      const { rows } = (await db.execute(sql`select * from ${sql.identifier(name)}`)) as unknown as { rows: unknown[] };
      expect(rows, name).toEqual([]);
    }
  });
});

describe("the connection", () => {
  it("always checks the certificate of a database on another computer", () => {
    for (const mode of ["", "?sslmode=disable", "?sslmode=no-verify", "?sslmode=require&channel_binding=require"]) {
      const options = connectionOptions(`postgres://me:p%40ss@db.example.test/app${mode}`);
      expect(options).toMatchObject({ ssl: { rejectUnauthorized: true } });
      expect(options.connectionString).not.toContain("sslmode");
      expect(options.connectionString).toContain("me:p%40ss@db.example.test/app");
    }
    expect(connectionOptions("postgres://me@localhost:5432/app")).toEqual({ connectionString: "postgres://me@localhost:5432/app" });
  });
});
