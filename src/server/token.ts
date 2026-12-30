import { SignJWT, jwtVerify } from "jose";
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

export function signSession(userId: string, secret: string): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key(secret));
}

/** Returns the user id, or null for anything forged, expired or malformed. */
export async function readSession(token: string | undefined, secret: string): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    return z.uuid().parse(payload.sub);
  } catch {
    return null;
  }
}
