/** The Version card's words in Settings (#8). */
import type { RunningCommit, UpdateRecord } from "../../src/shared/api.ts";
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
