export type StudentLevel = "SSC" | "HSC" | "UNIVERSITY";

export const DEFAULT_SSC_CLASS_LIMIT = 8;

/** NO_LIMIT_SET means the app has no rule for this level. It does not mean the scribe is eligible. */
export type ClassFlag = "WITHIN_LIMIT" | "ABOVE_LIMIT" | "NO_LIMIT_SET";

/** Advice only. The exam officer always decides. */
export function classFlag(level: StudentLevel, scribeClass: number, sscLimit = DEFAULT_SSC_CLASS_LIMIT): ClassFlag {
  if (level !== "SSC") return "NO_LIMIT_SET";
  return scribeClass > sscLimit ? "ABOVE_LIMIT" : "WITHIN_LIMIT";
}
