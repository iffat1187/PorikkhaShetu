import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

/** Any Postgres connection: Neon, a local server, or PGlite in tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** A database on another computer is reached only over TLS with a checked certificate, whatever the link says. */
export function connectionOptions(link: string) {
  const url = new URL(link);
  if (LOCAL_HOSTS.includes(url.hostname)) return { connectionString: link };
  for (const name of ["sslmode", "ssl", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) url.searchParams.delete(name);
  return { connectionString: url.href, ssl: { rejectUnauthorized: true } };
}

export function createPool(connectionString: string, max = 5): Pool {
  return new Pool({ ...connectionOptions(connectionString), max, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 10_000 });
}

export function connect(pool: Pool) {
  return drizzle(pool, { schema });
}

const globalStore = globalThis as unknown as { porikkhaDb?: Db };

/** Opened on first use, so pages without data never need the database. */
export function getDb(): Db {
  if (!globalStore.porikkhaDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
    globalStore.porikkhaDb = connect(createPool(url));
  }
  return globalStore.porikkhaDb;
}
