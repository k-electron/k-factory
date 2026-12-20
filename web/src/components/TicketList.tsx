import { CircleCheck, CircleDashed, Hammer, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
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
import { useAction } from "../action";
import { api } from "../api";
import { openWithPromptTyped } from "../sessionView";
import { ticketWords } from "../tickets";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { ListRow } from "./ListRow";

/**
 * An Idea's Tickets as a checklist (#90), in GitHub's order: ticked once closed, locked while an
 * open issue blocks it, with what it waits on. It only shows them: a Ticket is closed on GitHub,
 * by the agent working it or the Owner, and each one links there. The Idea sheet's Progress
 * folds them under their count (ticket 455). An open Ticket with no open blocker offers Build,
 * which opens its own fresh Session at the Build Stage (ticket 659), where `canBuild`; a quiet
 * line above the rows then says it is the other way to work them (ADR 0072).
 */
export function TicketRows({
  tickets,
  ideaId,
  canBuild = false,
}: {
  tickets: Ticket[];
  ideaId?: string;
  canBuild?: boolean;
}) {
  const builds = (ticket: Ticket) =>
    canBuild && !ticket.done && ticket.waitingOn.length === 0;
  return (
    <>
      {/* The other way to work the tickets, beside the Route that builds them all (ADR 0072). */}
      {ideaId && tickets.some(builds) ? (
        <p className="px-3 text-muted-foreground text-xs">
          Or build one yourself, a fresh Session each
        </p>
      ) : null}
      <ItemGroup aria-label="Tickets">
        {tickets.map((ticket) => (
          <TicketRow
            key={ticket.number}
            ticket={ticket}
            buildFor={builds(ticket) ? ideaId : undefined}
          />
        ))}
      </ItemGroup>
    </>
  );
}

function TicketRow({ ticket, buildFor }: { ticket: Ticket; buildFor?: string }) {
  const waiting = !ticket.done && ticket.waitingOn.length > 0;
  const Icon = ticket.done ? CircleCheck : waiting ? Lock : CircleDashed;
  return (
    <ListRow aria-label={ticketWords(ticket)}>
      <ItemMedia className="translate-y-0.5 self-start">
        <Icon
          aria-hidden
          className={cn(
            "size-4",
            ticket.done ? "text-status-done" : "text-muted-foreground",
          )}
        />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0.5 wrap-anywhere">
        <ItemTitle className={cn(ticket.done && "text-muted-foreground line-through")}>
          {ticket.title}
        </ItemTitle>
        {waiting ? (
          <ItemDescription>Waits on {waitingOnWords(ticket)}</ItemDescription>
        ) : null}
      </ItemContent>
      <ItemActions className="self-start">
        {buildFor ? <BuildTicket ideaId={buildFor} ticket={ticket} /> : null}
        {/* A 44 px target on touch, the number at its right edge (ticket 175). */}
        <Button
          asChild
          variant="link"
          size="sm"
          className="h-auto p-0 text-xs pointer-coarse:-my-2.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-end"
        >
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
    </ListRow>
  );
}

/**
 * Builds the Ticket on its own (ticket 659): a fresh Session at the Build Stage with
 * `/implement #<ticket>` typed in, opened as Start Session opens one.
 */
function BuildTicket({ ideaId, ticket }: { ideaId: string; ticket: Ticket }) {
  const building = useAction();
  const build = () =>
    void building.run(async () => {
      const { sessionId } = await api.openSession(ideaId, {
        policy: "fresh",
        ticket: ticket.number,
      });
      openWithPromptTyped(sessionId, ideaId);
    });
  // An icon, so the row keeps its title on one line; its name says what it builds.
  return (
    <Callout error={building.error}>
      <HostButton
        variant="outline"
        size="icon"
        // As tall as the title's line in the row, its target spilling over, as the number's does.
        className="-my-2 pointer-coarse:-my-3"
        busy={building.busy}
        onClick={build}
        aria-label={`Build #${ticket.number}`}
      >
        <Hammer />
      </HostButton>
    </Callout>
  );
}
