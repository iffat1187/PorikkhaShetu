import { describe, expect, it } from "vitest";
import { type NominationFacts, activeNomination, canActivateStandby, paperStatus } from "./status";

const main = (over: Partial<NominationFacts> = {}): NominationFacts => ({
  kind: "MAIN", response: "ACCEPTED", approval: "APPROVED", activatedAt: null, checkState: "CONFIRMED", ...over,
});
const standby = (over: Partial<NominationFacts> = {}) => main({ kind: "STANDBY", checkState: "OPEN", ...over });
const now = new Date("2027-01-15T02:00:00Z");
const codes = (nominations: NominationFacts[]) => paperStatus(nominations).steps.map((step) => step.code);

describe("paper status", () => {
  it("T9: moves through No scribe, At risk and Ready", () => {
    expect(paperStatus([])).toMatchObject({ status: "NO_SCRIBE", steps: [{ code: "NOMINATE_MAIN", actor: "STUDENT" }] });
    expect(paperStatus([main({ response: "INVITED", approval: "PENDING", checkState: null })])).toMatchObject({
      status: "NO_SCRIBE", steps: [{ code: "MAIN_MUST_REPLY", actor: "SCRIBE" }],
    });
    expect(paperStatus([main()])).toMatchObject({ status: "AT_RISK", steps: [{ code: "NOMINATE_STANDBY" }] });
    expect(paperStatus([main(), standby()])).toEqual({ status: "READY", steps: [], noBackup: false });
  });

  it("names every missing step", () => {
    expect(codes([main({ approval: "PENDING", checkState: "MISMATCH" }), standby({ response: "INVITED", approval: "PENDING" })])).toEqual([
      "APPROVE_SCRIBE", "COMPLETE_CHECK", "STANDBY_MUST_REPLY", "APPROVE_STANDBY",
    ]);
  });

  it("asks for a replacement when the main scribe is rejected, and never reads Ready", () => {
    expect(paperStatus([main({ approval: "REJECTED" })])).toMatchObject({ status: "AT_RISK" });
    expect(codes([main({ approval: "REJECTED" }), standby()])).toEqual(["ACTIVATE_STANDBY"]);
  });

  it("follows the new main scribe after an earlier one was rejected", () => {
    const old = main({ approval: "REJECTED" });
    expect(paperStatus([old, main(), standby()]).status).toBe("READY");
  });
});

describe("standby takeover", () => {
  const gone = main({ response: "WITHDRAWN", checkState: "CLOSED" });

  it("reads No scribe until the student activates the standby", () => {
    expect(paperStatus([gone, standby()])).toMatchObject({ status: "NO_SCRIBE", steps: [{ code: "ACTIVATE_STANDBY" }] });
  });

  it("T6: needs an accepted and approved standby, and no main scribe", () => {
    expect(canActivateStandby([gone, standby()], standby())).toBe(true);
    for (const over of [{ approval: "PENDING" }, { approval: "REJECTED" }, { response: "INVITED" }] as const) {
      expect(canActivateStandby([gone, standby(over)], standby(over))).toBe(false);
    }
    expect(canActivateStandby([main(), standby()], standby())).toBe(false);
  });

  it("T6 and T11: reads Ready only after the standby's check is confirmed", () => {
    const activated = standby({ activatedAt: now });
    expect(activeNomination([gone, activated])).toBe(activated);
    expect(paperStatus([gone, activated])).toMatchObject({ status: "AT_RISK", steps: [{ code: "COMPLETE_CHECK" }] });
    expect(paperStatus([gone, standby({ activatedAt: now, checkState: "CONFIRMED" })])).toEqual({
      status: "READY", steps: [], noBackup: true,
    });
  });

  it("reads No scribe when the activated standby also withdraws", () => {
    expect(paperStatus([gone, standby({ activatedAt: now, response: "WITHDRAWN" })]).status).toBe("NO_SCRIBE");
  });
});
