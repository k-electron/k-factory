/** The Version card's words in Settings (#8). */
import type { RunningCommit, UpdateRecord, UpdateStep } from "../../src/shared/api.ts";
import { timeWords } from "./ago.ts";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const DAY_AND_YEAR = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** The running commit; its year shows when it isn't this year's. */
export function runningWords(running: RunningCommit | null, now: number): string {
  if (!running) return "Not a git checkout, so no commit to show";
  const thisYear =
    new Date(running.committedAt).getFullYear() === new Date(now).getFullYear();
  const day = (thisYear ? DAY : DAY_AND_YEAR).format(running.committedAt);
  return `${running.commit} · ${day} · ${running.subject}`;
}

export function lastUpdateWords(record: UpdateRecord | null, now: number): string {
  if (!record) return "No update has run on this Host yet";
  const when = timeWords(record.at, now);
  switch (record.outcome) {
    case "up-to-date":
      return `Up to date, checked ${when}`;
    case "updated":
      return `Updated from ${record.from} to ${record.to}, ${when}`;
    case "failed":
      return `Update failed ${when}: ${record.reason}${record.running ? `. Still running ${record.running}` : ""}`;
  }
}

/** How many steps an update run has, for its Progress (ticket 390). */
export const UPDATE_STEPS = 3;

const STEP_WORDS: Record<UpdateStep, string> = {
  fetch: "Getting main",
  build: "Building and testing",
  restart: "Starting the new version",
  back: "The new version didn't answer, going back",
};

const STEP_PLACE: Record<UpdateStep, number> = {
  fetch: 1,
  build: 2,
  restart: 3,
  back: 3,
};

/**
 * A run's step as its Progress shows it: its place among the three, and its words. Going back
 * comes after the restart, so it stays at the last place and says why instead of a count.
 */
export function progressOf(step: UpdateStep): { place: number; words: string } {
  const place = STEP_PLACE[step];
  return {
    place,
    words:
      step === "back"
        ? STEP_WORDS.back
        : `${STEP_WORDS[step]}, step ${place} of ${UPDATE_STEPS}`,
  };
}
