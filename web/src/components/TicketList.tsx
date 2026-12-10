import { CircleCheck, CircleDashed, Lock } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { cn } from "@/lib/utils";
import type { Ticket } from "../../../src/shared/api.ts";
import { waitingOnWords } from "../../../src/shared/waiting.ts";
import { ticketCount, ticketWords } from "../tickets";

/**
 * An Idea's Tickets as a checklist (#90), in GitHub's order: ticked once closed, locked while an
 * open issue blocks it, with what it waits on. It only shows them: a Ticket is closed on GitHub,
 * by the agent working it or the Owner, and each one links there.
 */
export function TicketList({ tickets }: { tickets: Ticket[] }) {
  const headingId = useId();
  const count = ticketCount(tickets);
  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={headingId} className="font-medium text-sm">
          Tickets
        </h3>
        <span className="text-muted-foreground text-xs">{count?.short}</span>
      </div>
      <ItemGroup aria-label="Tickets">
        {tickets.map((ticket) => (
          <TicketRow key={ticket.number} ticket={ticket} />
        ))}
      </ItemGroup>
    </section>
  );
}

function TicketRow({ ticket }: { ticket: Ticket }) {
  const waiting = !ticket.done && ticket.waitingOn.length > 0;
  const Icon = ticket.done ? CircleCheck : waiting ? Lock : CircleDashed;
  return (
    <Item
      role="listitem"
      aria-label={ticketWords(ticket)}
      size="sm"
      className="flex-nowrap items-start gap-2 px-0 py-1.5"
    >
      <ItemMedia>
        <Icon
          aria-hidden
          className={cn(
            "size-4",
            ticket.done ? "text-status-live" : "text-muted-foreground",
          )}
        />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0.5 wrap-anywhere">
        <ItemTitle
          className={cn(
            "w-auto font-normal",
            ticket.done && "text-muted-foreground line-through",
          )}
        >
          {ticket.title}
        </ItemTitle>
        {waiting ? (
          <ItemDescription className="text-xs">
            Waits on {waitingOnWords(ticket)}
          </ItemDescription>
        ) : null}
      </ItemContent>
      <ItemActions>
        <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
          <a
            href={ticket.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`#${ticket.number} on GitHub`}
          >
            #{ticket.number}
          </a>
        </Button>
      </ItemActions>
    </Item>
  );
}
