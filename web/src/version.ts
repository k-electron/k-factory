/** The Version card's words in Settings (#8). */
import type { RunningCommit, UpdateRecord } from "../../src/shared/api.ts";
import { ago } from "./ago.ts";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function runningWords(running: RunningCommit | null): string {
  if (!running) return "Not a git checkout, so no commit to show";
  return `${running.commit} · ${DAY.format(running.committedAt)} · ${running.subject}`;
}

export function lastUpdateWords(record: UpdateRecord | null, now: number): string {
  if (!record) return "No update has run on this Host yet";
  const when = ago(record.at, now);
  switch (record.outcome) {
    case "up-to-date":
      return `Up to date, checked ${when}`;
    case "updated":
      return `Updated from ${record.from} to ${record.to}, ${when}`;
    case "failed":
      return `Update failed ${when}: ${record.reason}. Still running ${record.from}`;
  }
}
