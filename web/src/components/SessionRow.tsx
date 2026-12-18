import { RotateCcw, Square, SquareTerminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Session } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api } from "../api";
import { answerWords, useAnswer } from "../attention";
import { canCarryOn } from "../carryOn";
import {
  carriedOnAfterLimitWords,
  carriedOnByItselfWords,
  endingWords,
  GAVE_UP_WORDS,
  NOT_FOUND_WORDS,
  useCarryOn,
  useCarryOnClosed,
} from "../ending";
import { useLatestReply } from "../latestReply";
import { placeLabel } from "../place";
import { followLink, routePath } from "../route";
import { statusOf } from "../status";
import { sessionLeads } from "../turn";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import { HostButton } from "./HostWait";
import { StatusBadge } from "./StatusBadge";

/**
 * The Idea's latest Session, first in its sheet (ticket 454, Storyboards 2, 5 and 11): its state,
 * what the agent last said, and the Session's controls, which live here and nowhere else in the
 * sheet. Flat on `shade-band`, a group's ground inside a sheet (design language 1.5); its look
 * never changes with the Session's state.
 */
export function SessionRow({
  session,
  stages,
}: {
  session: Session;
  stages: AppState["stages"];
}) {
  const reply = useLatestReply(session);
  const carryingOn = useCarryOn(session.id, { ideaId: session.ideaId });
  const carryingClosed = useCarryOnClosed(session.ideaId ?? undefined, session.id, {
    inPlace: false,
  });
  // A Closed Session carries on its conversation too (ticket 257, Storyboard 11 step 3).
  const closed = session.ending?.kind === "closed";
  const carrying = closed ? carryingClosed : carryingOn;
  const stopping = useAction();
  const answer = useAnswer();
  const { state } = session;
  const why =
    session.ending && canCarryOn(session.ending) ? endingWords(session.ending) : "";
  const inChat = { page: "terminal", sessionId: session.id, view: "chat" } as const;
  const idea = session.ideaId ?? undefined;
  return (
    <section aria-label="Session" className="grid gap-2 rounded-lg bg-shade-band p-3">
      {/* Its one state trails the words, so as it changes only where they are cut moves. */}
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="min-w-0 truncate">
          Session at {placeLabel(stages, session.stageId)}
          {session.ticket !== null ? ` for Ticket #${session.ticket}` : ""} ·{" "}
          {session.launch.model}
        </span>
        <StatusBadge state={statusOf(session)} />
      </div>
      {state === "running" ? <ContextFill reading={session.context} /> : null}
      {session.conversationNotFound ? (
        <p className="text-muted-foreground text-sm">{NOT_FOUND_WORDS}</p>
      ) : null}
      {why ? <p className="text-muted-foreground text-sm">{why}</p> : null}
      {session.carriedOnByItselfAt !== null ? (
        <p className="text-muted-foreground text-sm">
          {carriedOnByItselfWords(session.carriedOnByItselfAt)}
        </p>
      ) : null}
      {session.gaveUpCarryingOn ? (
        <p className="text-muted-foreground text-sm">{GAVE_UP_WORDS}</p>
      ) : null}
      {session.carriedOnAfterLimitAt !== null ? (
        <p className="text-muted-foreground text-sm">
          {carriedOnAfterLimitWords(session.carriedOnAfterLimitAt)}
        </p>
      ) : null}
      {/* Three lines' room whatever lands in it, so a reply arriving never moves the sheet. */}
      <p
        className={cn(
          "line-clamp-3 h-[3lh] whitespace-pre-line text-sm wrap-anywhere",
          reply.kind === "reply" ? "" : "text-muted-foreground",
        )}
      >
        {reply.kind === "loading" ? "" : plainOf(reply.text)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="link" className="mr-auto h-auto p-0 pointer-coarse:h-11">
          <a href={routePath(inChat)} onClick={followLink(inChat)}>
            Read more
          </a>
        </Button>
        {closed || canCarryOn(session.ending) ? (
          <Callout error={carrying.error}>
            <HostButton
              variant="outline"
              className="pointer-coarse:h-11"
              busy={carrying.busy}
              onClick={() => void carrying.carryOn()}
            >
              <RotateCcw /> Carry on
            </HostButton>
          </Callout>
        ) : null}
        {state === "stopped" ? null : (
          <>
            <Callout error={stopping.error}>
              <HostButton
                variant="ghost"
                size="icon"
                className="pointer-coarse:size-11"
                aria-label="Close Session"
                busy={stopping.busy}
                onClick={() => void stopping.run(() => api.stopSession(session.id))}
              >
                <Square />
              </HostButton>
            </Callout>
            {/* The sheet's one default Button while Claude Code works or Waits (ticket 354). */}
            <Button
              variant={sessionLeads(session) ? "default" : "outline"}
              className="pointer-coarse:h-11"
              onClick={() => answer(session, idea)}
            >
              <SquareTerminal /> {answerWords(session)}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

/** A reply's Markdown read as plain lines: its marks dropped, so three lines say the most. */
function plainOf(text: string): string {
  return text
    .split("\n")
    .filter((line) => !line.trim().startsWith("```"))
    .map((line) =>
      line
        .replace(/^\s{0,3}(?:#{1,6}\s+|[-*+]\s+|>\s?)/, "")
        .replace(/(\*\*|__|`)/g, "")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"),
    )
    .filter((line) => line.trim() !== "")
    .join("\n");
}
