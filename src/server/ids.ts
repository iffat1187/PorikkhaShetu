import { z } from "zod";

/** Ids come from addresses and forms. Postgres raises an error for a malformed one, so check first. */
export function isId(value: unknown): value is string {
  return z.uuid().safeParse(value).success;
}
