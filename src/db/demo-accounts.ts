/** Public demo logins. They protect made-up data only. */
export const DEMO_ACCOUNTS = [
  { key: "student", role: "STUDENT", email: "student@demo.test", password: "Student#2026" },
  { key: "scribeMain", role: "SCRIBE", email: "scribe1@demo.test", password: "Scribe#2026" },
  { key: "scribeStandby", role: "SCRIBE", email: "scribe2@demo.test", password: "Scribe#2026" },
  { key: "officer", role: "OFFICER", email: "officer@demo.test", password: "Officer#2026" },
  { key: "coordinator", role: "COORDINATOR", email: "coordinator@demo.test", password: "Coord#2026" },
  { key: "admin", role: "ADMIN", email: "admin@demo.test", password: "Admin#2026" },
] as const;

export type DemoAccountKey = (typeof DEMO_ACCOUNTS)[number]["key"];
