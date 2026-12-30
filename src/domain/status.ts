import type { CheckState } from "./check";

export type NominationFacts = {
  kind: "MAIN" | "STANDBY";
  response: "INVITED" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";
  approval: "PENDING" | "APPROVED" | "REJECTED";
  activatedAt: Date | null;
  /** State of the latest check, or null when there is none yet. */
  checkState: CheckState | null;
};

export type PaperStatus = "READY" | "AT_RISK" | "NO_SCRIBE";
export type Actor = "STUDENT" | "SCRIBE" | "OFFICER" | "BOTH";
export type StepCode =
  | "NOMINATE_MAIN"
  | "MAIN_MUST_REPLY"
  | "ACTIVATE_STANDBY"
  | "STANDBY_MUST_REPLY"
  | "APPROVE_SCRIBE"
  | "REPLACE_REJECTED_SCRIBE"
  | "COMPLETE_CHECK"
  | "NOMINATE_STANDBY"
  | "APPROVE_STANDBY";
export type Step = { code: StepCode; actor: Actor };
export type StatusResult = {
  status: PaperStatus;
  /** Missing steps, most urgent first. Empty when Ready. */
  steps: Step[];
  /** True when an activated standby is in use, so nobody is left in reserve. */
  noBackup: boolean;
};

export const isLive = (n: NominationFacts) =>
  (n.response === "INVITED" || n.response === "ACCEPTED") && n.approval !== "REJECTED";

const isUsableStandby = (n: NominationFacts) =>
  n.kind === "STANDBY" && !n.activatedAt && n.response === "ACCEPTED" && n.approval === "APPROVED";

/** The scribe who is due to sit with the student: an activated standby first, otherwise the main scribe. */
export function activeNomination<T extends NominationFacts>(nominations: T[]): T | undefined {
  const accepted = (n: T) => n.response === "ACCEPTED";
  return (
    nominations.find((n) => isLive(n) && n.activatedAt) ??
    nominations.find((n) => isLive(n) && n.kind === "MAIN") ??
    nominations.find((n) => accepted(n) && n.kind === "MAIN" && n.approval === "REJECTED")
  );
}

/** A standby may take over only when accepted, approved, and no other scribe is due to attend. */
export function canActivateStandby<T extends NominationFacts>(nominations: T[], standby: T): boolean {
  const active = activeNomination(nominations);
  return isUsableStandby(standby) && (!active || active.approval === "REJECTED");
}

export function paperStatus(nominations: NominationFacts[]): StatusResult {
  const active = activeNomination(nominations);
  const standby = nominations.find((n) => n.kind === "STANDBY" && !n.activatedAt && isLive(n));

  if (!active || active.response !== "ACCEPTED") {
    let step: Step;
    if (active) step = { code: active.activatedAt ? "STANDBY_MUST_REPLY" : "MAIN_MUST_REPLY", actor: "SCRIBE" };
    else if (standby && isUsableStandby(standby)) step = { code: "ACTIVATE_STANDBY", actor: "STUDENT" };
    else step = { code: "NOMINATE_MAIN", actor: "STUDENT" };
    return { status: "NO_SCRIBE", steps: [step], noBackup: false };
  }

  const steps: Step[] = [];
  const noBackup = active.activatedAt !== null;

  if (active.approval === "PENDING") steps.push({ code: "APPROVE_SCRIBE", actor: "OFFICER" });
  if (active.approval === "REJECTED") {
    steps.push(
      standby && isUsableStandby(standby)
        ? { code: "ACTIVATE_STANDBY", actor: "STUDENT" }
        : { code: "REPLACE_REJECTED_SCRIBE", actor: "STUDENT" },
    );
  } else if (active.checkState !== "CONFIRMED") {
    steps.push({ code: "COMPLETE_CHECK", actor: "BOTH" });
  }

  if (!noBackup) {
    if (!standby) steps.push({ code: "NOMINATE_STANDBY", actor: "STUDENT" });
    else {
      if (standby.response !== "ACCEPTED") steps.push({ code: "STANDBY_MUST_REPLY", actor: "SCRIBE" });
      if (standby.approval !== "APPROVED") steps.push({ code: "APPROVE_STANDBY", actor: "OFFICER" });
    }
  }

  return { status: steps.length === 0 ? "READY" : "AT_RISK", steps, noBackup };
}
