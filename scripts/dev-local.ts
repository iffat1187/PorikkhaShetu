/**
 * Runs the app with a demo database inside this folder (.localdb), so no Postgres or .env is needed.
 * It speaks the normal Postgres protocol, so the app code is the same as on Vercel with Neon.
 * `npm run dev:local -- --reset` starts again with fresh demo data.
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FOLDER = ".localdb";
const PORT = 54329;

/** Kept between runs, so a restart does not log people out or make the data unreadable. */
function localSecret(name: string): string {
  const file = join(FOLDER, name);
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"));
  return readFileSync(file, "utf8").trim();
}

async function main() {
  mkdirSync(FOLDER, { recursive: true });
  const db = await PGlite.create(join(FOLDER, "data"));
  const server = new PGLiteSocketServer({ db, port: PORT, host: "127.0.0.1", maxConnections: 20 });
  await server.start();

  // These win over .env, so a Neon link there is never touched.
  const env = {
    ...process.env,
    DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`,
    DATABASE_URL_UNPOOLED: "",
    SESSION_SECRET: localSecret("session-secret"),
    DATA_ENCRYPTION_KEY: localSecret("data-key"),
  };
  const run = (args: string[]) => spawn(process.execPath, args, { env, stdio: "inherit" });
  const finish = async (code: number) => {
    await server.stop();
    await db.close();
    process.exit(code);
  };

  const reset = process.argv.includes("--reset") ? ["--reset"] : [];
  const setup = run(["--import", "tsx", "scripts/setup-db.ts", ...reset]);
  setup.on("exit", (code) => {
    if (code !== 0) return void finish(code ?? 1);
    console.log("Demo database ready in .localdb. Press Ctrl+C to stop.");
    const next = run([join("node_modules", "next", "dist", "bin", "next"), "dev"]);
    process.on("SIGINT", () => {}); // Next.js gets the same Ctrl+C and stops first.
    process.on("SIGTERM", () => next.kill());
    next.on("exit", (nextCode) => void finish(nextCode ?? 0));
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
