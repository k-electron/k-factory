import type { IssueSummary } from "./api.ts";

/** The issues a Ticket or a child Idea waits on, as "#12 Write tokens and #14 Add a switch". */
export function waitingOnWords({ waitingOn }: { waitingOn: IssueSummary[] }): string {
  return waitingOn.map((issue) => `#${issue.number} ${issue.title}`).join(" and ");
}

/** Whether an open issue blocks this child Idea, so it can't be Moved yet (#91). */
export function isLocked({ waitingOn }: { waitingOn: IssueSummary[] }): boolean {
  return waitingOn.length > 0;
}
