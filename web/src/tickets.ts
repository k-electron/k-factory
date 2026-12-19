/** How an Idea's Tickets read on the board (#90). */
import type { Ticket } from "../../src/shared/api.ts";
import { waitingOnWords } from "../../src/shared/waiting.ts";

/** How many of `total` are done, as a Figure's parts (design language 1.8): "3", "of 5 done". */
export const doneOf = (done: number, total: number) => ({
  value: `${done}`,
  rest: `of ${total} done`,
});

/** How many of the tickets are done: a Figure's parts for the card, long for a screen reader. */
export function ticketCount(
  tickets: Ticket[],
): { value: string; rest: string; long: string } | undefined {
  if (tickets.length === 0) return undefined;
  const done = tickets.filter((ticket) => ticket.done).length;
  return {
    ...doneOf(done, tickets.length),
    long: `${done} of ${tickets.length} tickets done`,
  };
}

/** A Ticket as a screen reader says it: its title, then done, open, or what it waits on. */
export function ticketWords(ticket: Ticket): string {
  if (ticket.done) return `${ticket.title}, done`;
  if (ticket.waitingOn.length > 0)
    return `${ticket.title}, waits on ${waitingOnWords(ticket)}`;
  return `${ticket.title}, open`;
}
