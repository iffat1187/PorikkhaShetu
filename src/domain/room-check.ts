import { normalise } from "./check";

/** The short check with numbers and pictures: three items, compared like the two-sided check. */
export const ROOM_FIELDS = ["room", "startTime", "extraMinutes"] as const;
export type RoomField = (typeof ROOM_FIELDS)[number];
export type RoomAnswers = Record<RoomField, string>;

/** Items where the two people, or the saved paper, do not agree. */
export function roomDifferences(student: RoomAnswers, supervisor: RoomAnswers, paper: RoomAnswers): RoomField[] {
  return ROOM_FIELDS.filter((field) => {
    const answer = normalise(student[field]);
    return answer !== normalise(supervisor[field]) || answer !== normalise(paper[field]);
  });
}
