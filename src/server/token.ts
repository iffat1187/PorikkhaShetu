import { SignJWT, jwtVerify } from "jose";
import { randomUUID } from "node:crypto";
import { z } from "zod";

export const SESSION_HOURS = 8;
const MIN_SECRET_LENGTH = 32;

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`SESSION_SECRET must have at least ${MIN_SECRET_LENGTH} characters. See .env.example.`);
  }
  return secret;
}

const key = (secret: string) => new TextEncoder().encode(secret);

export type Session = { id: string; userId: string; expiresAt: Date };
const Payload = z.object({ sub: z.uuid(), jti: z.uuid(), exp: z.number() });

export function signSession(userId: string, secret: string): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key(secret));
}

/** Returns the session, or null for anything forged, expired or malformed. */
export async function readSession(token: string | undefined, secret: string): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    const { sub, jti, exp } = Payload.parse(payload);
    return { id: jti, userId: sub, expiresAt: new Date(exp * 1000) };
  } catch {
    return null;
  }
}
