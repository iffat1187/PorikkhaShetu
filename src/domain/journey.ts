import { HOUR_MS } from "./time";

export type JourneyInput = {
  previousExamEnd: Date;
  nextExamStart: Date;
  reportingHours: number;
  travelHours: number;
  delayHours: number;
  restHours: number;
};

export type JourneyLabel = "SAFE" | "TIGHT" | "RISKY" | "NOT_POSSIBLE";
export type JourneyResult = {
  label: JourneyLabel;
  availableHours: number;
  neededHours: number;
  /** Negative when there is not enough time. */
  spareHours: number;
};

const COMFORTABLE_SPARE_HOURS = 2;

/** Removes tiny decimal errors, such as 0.1 + 0.2. */
const tidy = (hours: number) => Math.round(hours * 100) / 100;

export function assessJourney(input: JourneyInput): JourneyResult {
  const gapHours = (input.nextExamStart.getTime() - input.previousExamEnd.getTime()) / HOUR_MS;
  const availableHours = tidy(gapHours - input.reportingHours);
  const minimumHours = tidy(input.travelHours + input.delayHours);
  const neededHours = tidy(minimumHours + input.restHours);
  const spareHours = tidy(availableHours - neededHours);

  let label: JourneyLabel;
  if (availableHours <= 0 || availableHours < minimumHours) label = "NOT_POSSIBLE";
  else if (spareHours < 0) label = "RISKY";
  else if (spareHours < COMFORTABLE_SPARE_HOURS) label = "TIGHT";
  else label = "SAFE";

  return { label, availableHours, neededHours, spareHours };
}
