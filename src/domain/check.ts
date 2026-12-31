import { asciiDigits } from "./digits";

/** The two-sided check: two people answer the same five items without seeing each other's answers. */

export const CHECK_FIELDS = ["date", "startTime", "centre", "room", "meetingPoint"] as const;
export type CheckField = (typeof CHECK_FIELDS)[number];
export type Side = "STUDENT" | "SCRIBE";
export type CheckState = "OPEN" | "MISMATCH" | "MATCHED" | "CONFIRMED" | "CLOSED";
export type Answers = Record<CheckField, string>;

/** The saved timetable. Meeting point is agreed between the two people, so it is not part of the paper. */
export type PaperFacts = Omit<Answers, "meetingPoint">;

export type PlanCheck = {
  state: CheckState;
  /** Items that need a new answer after a mismatch. Empty means all five. */
  reopened: CheckField[];
  answers: Record<Side, Partial<Answers>>;
  submitted: Record<Side, boolean>;
  confirmed: Record<Side, boolean>;
};

/** BOTH_DIFFER_FROM_PAPER: the two sides agree with each other, but not with the timetable. */
export type Difference = { field: CheckField; kind: "SIDES_DIFFER" | "BOTH_DIFFER_FROM_PAPER" };

export type CheckError = "CLOSED" | "ALREADY_SUBMITTED" | "MISSING_ANSWER" | "NOT_MATCHED";
export type CheckResult =
  | { ok: true; check: PlanCheck; confirmationsCleared: boolean }
  | { ok: false; error: CheckError };

const other = (side: Side): Side => (side === "STUDENT" ? "SCRIBE" : "STUDENT");
const nobody = (): Record<Side, boolean> => ({ STUDENT: false, SCRIBE: false });

export function newCheck(): PlanCheck {
  return { state: "OPEN", reopened: [], answers: { STUDENT: {}, SCRIBE: {} }, submitted: nobody(), confirmed: nobody() };
}

/** Spacing, capital letters and Bangla digits never cause a mismatch. */
export function normalise(value: string): string {
  return asciiDigits(value).normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Lists every item that stops the plan from being confirmed. */
export function compareAnswers(student: Answers, scribe: Answers, paper: PaperFacts): Difference[] {
  return CHECK_FIELDS.flatMap((field): Difference[] => {
    const answer = normalise(student[field]);
    if (answer !== normalise(scribe[field])) return [{ field, kind: "SIDES_DIFFER" }];
    if (field !== "meetingPoint" && answer !== normalise(paper[field])) {
      return [{ field, kind: "BOTH_DIFFER_FROM_PAPER" }];
    }
    return [];
  });
}

/** The items this side may answer right now. */
export function editableFields(check: PlanCheck, side: Side): CheckField[] {
  switch (check.state) {
    case "CLOSED":
      return [];
    case "OPEN":
      return check.submitted[side] ? [] : [...CHECK_FIELDS];
    case "MISMATCH":
      return check.submitted[side] ? [] : check.reopened;
    case "MATCHED":
    case "CONFIRMED":
      return [...CHECK_FIELDS];
  }
}

/**
 * Saves one side's answers. Answers for items that are not open are ignored.
 * When both sides have submitted, the answers are compared.
 */
export function submitAnswers(check: PlanCheck, side: Side, given: Partial<Answers>, paper: PaperFacts): CheckResult {
  if (check.state === "CLOSED") return { ok: false, error: "CLOSED" };
  const open = editableFields(check, side);
  if (open.length === 0) return { ok: false, error: "ALREADY_SUBMITTED" };

  const mine: Partial<Answers> = { ...check.answers[side] };
  for (const field of open) {
    const value = given[field]?.trim();
    if (!value) return { ok: false, error: "MISSING_ANSWER" };
    mine[field] = value;
  }

  const settled = check.state === "MATCHED" || check.state === "CONFIRMED";
  const before = check.answers[side];
  if (settled && open.every((field) => normalise(before[field] ?? "") === normalise(mine[field] ?? ""))) {
    return { ok: true, check, confirmationsCleared: false };
  }

  const answers = { ...check.answers, [side]: mine };
  const submitted = settled ? { STUDENT: true, SCRIBE: true } : { ...check.submitted, [side]: true };
  const confirmationsCleared = check.confirmed.STUDENT || check.confirmed.SCRIBE;

  if (!submitted[other(side)]) {
    return { ok: true, check: { ...check, answers, submitted }, confirmationsCleared: false };
  }

  const differences = compareAnswers(answers.STUDENT as Answers, answers.SCRIBE as Answers, paper);
  const matched = differences.length === 0;
  return {
    ok: true,
    confirmationsCleared,
    check: {
      state: matched ? "MATCHED" : "MISMATCH",
      // Each centre has its own meeting points, so a new centre needs a new meeting point too.
      reopened: CHECK_FIELDS.filter((field) =>
        differences.some((difference) => difference.field === field || (field === "meetingPoint" && difference.field === "centre")),
      ),
      answers,
      submitted: matched ? submitted : nobody(),
      confirmed: nobody(),
    },
  };
}

/** The plan is confirmed only when both sides have confirmed a matching set of answers. */
export function confirmPlan(check: PlanCheck, side: Side): CheckResult {
  if (check.state === "CLOSED") return { ok: false, error: "CLOSED" };
  if (check.state !== "MATCHED" && check.state !== "CONFIRMED") return { ok: false, error: "NOT_MATCHED" };
  const confirmed = { ...check.confirmed, [side]: true };
  const state = confirmed.STUDENT && confirmed.SCRIBE ? "CONFIRMED" : "MATCHED";
  return { ok: true, check: { ...check, confirmed, state }, confirmationsCleared: false };
}
