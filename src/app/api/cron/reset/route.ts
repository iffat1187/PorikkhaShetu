import { createHash, timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { seedDemo } from "@/db/seed";

const MIN_SECRET_LENGTH = 16;
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Vercel calls this once a night (vercel.json) and sends the secret. Everyone else is refused. */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  const given = request.headers.get("authorization") ?? "";
  if (secret.length < MIN_SECRET_LENGTH || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return new Response("Not allowed", { status: 401 });
  }
  await seedDemo(getDb(), new Date());
  return Response.json({ reset: true });
}
