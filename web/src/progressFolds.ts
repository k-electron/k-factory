/** Which of the Idea sheet's Progress folds this Device keeps folded (ticket 455, §3.9). */
import { deviceValue } from "./deviceStorage.ts";

/** The folds of an Idea sheet's Progress: its Tickets and its Child Ideas. */
export type ProgressFold = "tickets" | "children";

const FOLDS: readonly ProgressFold[] = ["tickets", "children"];

/** The folds the Owner folded, for every Idea sheet; open until folded. */
export const progressFolds = deviceValue<readonly ProgressFold[]>({
  name: "progress-folded",
  version: 1,
  empty: [],
  read: (value) =>
    Array.isArray(value) ? FOLDS.filter((fold) => value.includes(fold)) : undefined,
  write: (value) => (value.length === 0 ? undefined : [...value]),
});
