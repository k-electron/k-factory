/** How an Idea's Tickets read on the board (#90). */
import type { IssueSummary, Ticket } from "../../src/shared/api.ts";

/** How many of the tickets are done: short for the card, long for a screen reader. */
export function ticketCount(
  tickets: Ticket[],
): { short: string; long: string } | undefined {
  if (tickets.length === 0) return undefined;
  const done = tickets.filter((ticket) => ticket.done).length;
  return {
    short: `${done} of ${tickets.length} done`,
    long: `${done} of ${tickets.length} tickets done`,
  };
}

/** The issues a Ticket or a child Idea waits on, as "#12 Write tokens and #14 Add a switch". */
export function waitingOnWords({ waitingOn }: { waitingOn: IssueSummary[] }): string {
  return waitingOn.map((issue) => `#${issue.number} ${issue.title}`).join(" and ");
}

/** A Ticket as a screen reader says it: its title, then done, open, or what it waits on. */
export function ticketWords(ticket: Ticket): string {
  if (ticket.done) return `${ticket.title}, done`;
  if (ticket.waitingOn.length > 0)
    return `${ticket.title}, waits on ${waitingOnWords(ticket)}`;
  return `${ticket.title}, open`;
}
