import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

/*
 * Personal data is encrypted before it reaches the database, so a copy of the database alone shows no names,
 * emails or notes. The key is only in the server's environment. Losing it makes the data unreadable.
 */

const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

const derived = new Map<string, Buffer>();

/** One secret, turned into a separate key for each purpose. */
function keyFor(purpose: "encrypt" | "index"): Buffer {
  const secret = process.env.DATA_ENCRYPTION_KEY?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(secret)) {
    throw new Error("DATA_ENCRYPTION_KEY must be 64 characters, 0-9 and a-f. See .env.example.");
  }
  const id = `${purpose} ${secret}`;
  const key = derived.get(id) ?? Buffer.from(hkdfSync("sha256", Buffer.from(secret, "hex"), "", `porikkhasetu ${purpose}`, 32));
  derived.set(id, key);
  return key;
}

/** Call before changing the database, so a missing key stops the work early. */
export function requireDataKey(): void {
  keyFor("encrypt");
}

/** AES-256-GCM. The column name is part of the seal, so a value moved to another column cannot be read. */
export function encrypt(value: string, column: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keyFor("encrypt"), iv).setAAD(Buffer.from(column));
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")}`;
}

/** Throws when the value was changed, belongs to another column or was sealed with another key. */
export function decrypt(sealed: string, column: string): string {
  const [version, data] = sealed.split(".");
  if (version !== VERSION || !data) throw new Error(`The value in ${column} is not encrypted.`);
  const bytes = Buffer.from(data, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", keyFor("encrypt"), bytes.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES });
  decipher.setAAD(Buffer.from(column)).setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
}

/** Encrypted emails cannot be searched, so logins look for this keyed hash instead. */
export function emailIndex(email: string): string {
  return createHmac("sha256", keyFor("index")).update(email.trim().toLowerCase()).digest("hex");
}
