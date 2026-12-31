import { describe, expect, it } from "vitest";
import { type Answers, type CheckResult, type PlanCheck, confirmPlan, editableFields, newCheck, submitAnswers } from "./check";

const paper = { date: "2027-01-15", startTime: "10:00", centre: "centre-a", room: "204" };
const right: Answers = { ...paper, meetingPoint: "main-gate" };

function must(result: CheckResult): PlanCheck {
  if (!result.ok) throw new Error(result.error);
  return result.check;
}

function bothSubmit(student: Partial<Answers>, scribe: Partial<Answers>, from = newCheck()): PlanCheck {
  return must(submitAnswers(must(submitAnswers(from, "STUDENT", student, paper)), "SCRIBE", scribe, paper));
}

const confirmed = () => must(confirmPlan(must(confirmPlan(bothSubmit(right, right), "STUDENT")), "SCRIBE"));

describe("two-sided check", () => {
  it("T1: allows confirmation when every item matches, and needs both sides", () => {
    const matched = bothSubmit(right, right);
    expect(matched.state).toBe("MATCHED");
    const one = must(confirmPlan(matched, "STUDENT"));
    expect(one.state).toBe("MATCHED");
    expect(must(confirmPlan(one, "STUDENT")).state).toBe("MATCHED"); // the same side twice is not enough
    expect(must(confirmPlan(one, "SCRIBE")).state).toBe("CONFIRMED");
  });

  it("T2: blocks confirmation and names the item that differs", () => {
    const check = bothSubmit(right, { ...right, startTime: "14:00" });
    expect(check.state).toBe("MISMATCH");
    expect(check.reopened).toEqual(["startTime"]);
    expect(confirmPlan(check, "STUDENT")).toEqual({ ok: false, error: "NOT_MATCHED" });
  });

  it("reopens only the named item, and waits for both sides again", () => {
    const check = bothSubmit(right, { ...right, startTime: "14:00" });
    expect(editableFields(check, "STUDENT")).toEqual(["startTime"]);
    const first = must(submitAnswers(check, "SCRIBE", { startTime: "10:00", room: "999" }, paper));
    expect(first.state).toBe("MISMATCH");
    expect(first.answers.SCRIBE.room).toBe("204"); // a closed item cannot be changed
    expect(must(submitAnswers(first, "STUDENT", { startTime: "10:00" }, paper)).state).toBe("MATCHED");
  });

  it("does not let a side change its answers while waiting for the other", () => {
    const check = must(submitAnswers(newCheck(), "STUDENT", right, paper));
    expect(check.state).toBe("OPEN");
    expect(submitAnswers(check, "STUDENT", right, paper)).toEqual({ ok: false, error: "ALREADY_SUBMITTED" });
  });

  it("T4: a change after one side confirms clears both confirmations", () => {
    const one = must(confirmPlan(bothSubmit(right, right), "STUDENT"));
    const result = submitAnswers(one, "SCRIBE", { ...right, meetingPoint: "library" }, paper);
    expect(result).toMatchObject({ ok: true, confirmationsCleared: true });
    expect(must(result)).toMatchObject({
      state: "MISMATCH",
      reopened: ["meetingPoint"],
      confirmed: { STUDENT: false, SCRIBE: false },
    });
  });

  it("a change to a confirmed plan clears both confirmations", () => {
    const changed = must(submitAnswers(confirmed(), "STUDENT", { ...right, room: "205" }, paper));
    expect(changed).toMatchObject({ state: "MISMATCH", confirmed: { STUDENT: false, SCRIBE: false } });
  });

  it("saving the same answers again keeps the confirmations", () => {
    const again = submitAnswers(confirmed(), "STUDENT", { ...right, room: " 204 " }, paper);
    expect(again).toMatchObject({ ok: true, confirmationsCleared: false, check: { state: "CONFIRMED" } });
  });

  it("T12: catches both sides entering the same wrong time", () => {
    const wrong = { ...right, startTime: "14:00" };
    const check = bothSubmit(wrong, wrong);
    expect(check.state).toBe("MISMATCH");
    expect(check.reopened).toEqual(["startTime"]);
  });

  it("ignores spacing and capital letters in the room", () => {
    const roomy = { ...paper, room: "Room 2B" };
    const student = must(submitAnswers(newCheck(), "STUDENT", { ...right, room: " room  2b " }, roomy));
    expect(must(submitAnswers(student, "SCRIBE", { ...right, room: "ROOM 2B" }, roomy)).state).toBe("MATCHED");
  });

  it("rejects missing answers and closed checks", () => {
    expect(submitAnswers(newCheck(), "STUDENT", { ...right, room: "  " }, paper)).toEqual({ ok: false, error: "MISSING_ANSWER" });
    const closed: PlanCheck = { ...confirmed(), state: "CLOSED" };
    expect(submitAnswers(closed, "STUDENT", right, paper)).toEqual({ ok: false, error: "CLOSED" });
    expect(confirmPlan(closed, "SCRIBE")).toEqual({ ok: false, error: "CLOSED" });
  });
});

it("reopens the meeting point with the centre, because each centre has its own", () => {
  const wrong = { ...right, centre: "centre-b", meetingPoint: "front-gate" };
  expect(bothSubmit(wrong, wrong).reopened).toEqual(["centre", "meetingPoint"]);
});
