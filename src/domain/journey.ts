import { asciiDigits } from "./digits";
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

const MAX_HOURS = 200;

/** Reads a typed number of hours, such as "7" or "2.5". Null when it is not from 0 to 200. */
export function parseHours(typed: string): number | null {
  const text = asciiDigits(typed).trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const hours = Number(text);
  return hours <= MAX_HOURS ? hours : null;
}

export type BackupOptions = {
  /** The earliest start of the next exam that leaves time for travel, delays and rest. */
  earliestStart: Date;
  /** The longest journey that would fit, or null when even no travel at all would not fit. */
  longestTravelHours: number | null;
};

/** What would have to change for the journey to work. */
export function backupOptions(input: JourneyInput): BackupOptions {
  const { availableHours, neededHours } = assessJourney(input);
  const left = tidy(availableHours - input.delayHours - input.restHours);
  return {
    earliestStart: new Date(input.previousExamEnd.getTime() + (neededHours + input.reportingHours) * HOUR_MS),
    longestTravelHours: left > 0 ? left : null,
  };
}

export type Costs = { fees: number; travel: number; stay: number; food: number };

/** Reads an amount in taka, such as "1,500". An empty box means 0. Null when it is not a whole amount. */
export function parseTaka(typed: string): number | null {
  const text = asciiDigits(typed).replace(/,/g, "").trim();
  if (text === "") return 0;
  return /^\d{1,7}$/.test(text) ? Number(text) : null;
}

/** No budget gives no `left`. It is negative when the costs are above the budget. */
export function planBudget(costs: Costs, budget: number | null): { total: number; left: number | null } {
  const total = costs.fees + costs.travel + costs.stay + costs.food;
  return { total, left: budget === null ? null : budget - total };
}
