import { describe, expect, it } from "vitest";
import { classFlag } from "./eligibility";
import { assessJourney } from "./journey";
import { addDays, dhakaDate, dhakaTime, fromDhaka } from "./time";
import { attendanceWindow, defaultExtraMinutes, findClashes } from "./window";

const at = (time: string, date = "2027-01-15") => fromDhaka(date, time);

describe("Dhaka time", () => {
  it("uses the Dhaka date even when UTC is still on the day before", () => {
    const earlyMorning = at("02:30");
    expect(earlyMorning.toISOString()).toBe("2027-01-14T20:30:00.000Z");
    expect(dhakaDate(earlyMorning)).toBe("2027-01-15");
    expect(dhakaTime(earlyMorning)).toBe("02:30");
  });

  it("adds days across a year end", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("attendance window and clashes (T7)", () => {
  const paper = { startsAt: at("10:00"), endsAt: at("12:00"), extraMinutes: 30 };

  it("runs from reporting time to the end of extra time", () => {
    const window = attendanceWindow(paper);
    expect([dhakaTime(window.start), dhakaTime(window.end)]).toEqual(["09:30", "12:30"]);
  });

  it("flags a class at 12:15 because extra time ends at 12:30", () => {
    const lesson = { start: at("12:15"), end: at("13:00") };
    expect(findClashes(attendanceWindow(paper), [lesson])).toEqual([lesson]);
    expect(findClashes(attendanceWindow({ ...paper, extraMinutes: 0 }), [lesson])).toEqual([]);
  });

  it("allows commitments that only touch the window", () => {
    const before = { start: at("08:00"), end: at("09:30") };
    const after = { start: at("12:30"), end: at("13:30") };
    expect(findClashes(attendanceWindow(paper), [before, after])).toEqual([]);
  });
});

describe("default extra time", () => {
  it.each([
    ["10:00", "12:00", 30],
    ["10:00", "13:00", 45],
    ["10:00", "10:30", 10],
    ["10:00", "11:01", 16],
  ])("from %s to %s gives %i minutes", (start, end, expected) => {
    expect(defaultExtraMinutes(at(start), at(end))).toBe(expected);
  });
});

describe("class flag (T13)", () => {
  it("flags only scribes above the SSC limit", () => {
    expect(classFlag("SSC", 8)).toBe("WITHIN_LIMIT");
    expect(classFlag("SSC", 9)).toBe("ABOVE_LIMIT");
    expect(classFlag("SSC", 9, 10)).toBe("WITHIN_LIMIT");
  });

  it("never claims a scribe is eligible where no limit is set", () => {
    expect(classFlag("HSC", 5)).toBe("NO_LIMIT_SET");
    expect(classFlag("UNIVERSITY", 12)).toBe("NO_LIMIT_SET");
  });
});

describe("Can I make it? (T8)", () => {
  const friday = "2027-01-15";
  const saturday = "2027-01-16";
  const journey = (end: string, start: Date) =>
    assessJourney({
      previousExamEnd: at(end, friday),
      nextExamStart: start,
      reportingHours: 1,
      travelHours: 10,
      delayHours: 3,
      restHours: 7,
    });

  it.each([
    ["12:00", at("10:00", saturday), { label: "TIGHT", availableHours: 21, neededHours: 20, spareHours: 1 }],
    ["16:30", at("10:00", saturday), { label: "RISKY", availableHours: 16.5, neededHours: 20, spareHours: -3.5 }],
    ["12:00", at("11:00", friday), { label: "NOT_POSSIBLE", availableHours: -2, neededHours: 20, spareHours: -22 }],
    ["12:00", at("14:00", saturday), { label: "SAFE", availableHours: 25, neededHours: 20, spareHours: 5 }],
  ])("first exam ends %s", (end, start, expected) => {
    expect(journey(end, start)).toEqual(expected);
  });

  it("treats the edges as written in the SRS", () => {
    expect(journey("12:00", at("11:00", saturday)).label).toBe("SAFE"); // exactly 2 hours spare
    expect(journey("12:00", at("09:00", saturday)).label).toBe("TIGHT"); // exactly 0 hours spare
    expect(journey("12:00", at("02:00", saturday)).label).toBe("RISKY"); // travel and delay just fit
    expect(journey("12:00", at("01:59", saturday)).label).toBe("NOT_POSSIBLE");
  });

  it("is not possible with no time available, even when nothing is needed", () => {
    const result = assessJourney({
      previousExamEnd: at("12:00"),
      nextExamStart: at("13:00"),
      reportingHours: 1,
      travelHours: 0,
      delayHours: 0,
      restHours: 0,
    });
    expect(result.label).toBe("NOT_POSSIBLE");
  });
});
