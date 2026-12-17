import { RotateCcw, Square, SquareTerminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Session } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api } from "../api";
import { ATTENTION_WORDS, answerWords, useAnswer } from "../attention";
import { canCarryOn } from "../carryOn";
import {
  carriedOnAfterLimitWords,
  carriedOnByItselfWords,
  endingWords,
  GAVE_UP_WORDS,
  NOT_FOUND_WORDS,
  sessionLabel,
  useCarryOn,
  useCarryOnClosed,
} from "../ending";
import { useLatestReply } from "../latestReply";
import { placeLabel } from "../place";
import { followLink, routePath } from "../route";
import { sessionLeads, turnWords } from "../turn";
import { Callout } from "./Callout";
import { ContextFill } from "./ContextMeter";
import { HostButton } from "./HostWait";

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
  const reading = { page: "terminal", sessionId: session.id, view: "reading" } as const;
  const idea = session.ideaId ?? undefined;
  return (
    <section aria-label="Session" className="grid gap-2 rounded-[10px] bg-shade-band p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <SessionBadges session={session} marks />
        <TurnWords session={session} />
        <span className="min-w-0 max-w-full truncate">
          Session at {placeLabel(stages, session.stageId)}
          {session.ticket !== null ? ` for Ticket #${session.ticket}` : ""} ·{" "}
          {session.launch.model}
        </span>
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
          <a href={routePath(reading)} onClick={followLink(reading)}>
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

/**
 * "Working" or "Your turn" beside a running Session's badges (ticket 354). Both words' room is kept
 * whichever shows, so the row never moves as they change.
 */
function TurnWords({ session }: { session: Session }) {
  const words = turnWords(session);
  if (words === null) return null;
  return (
    <span
      data-slot="session-turn"
      className={cn(
        "inline-grid shrink-0 text-muted-foreground",
        "before:invisible before:col-start-1 before:row-start-1 before:content-['Working']",
        "after:invisible after:col-start-1 after:row-start-1 after:content-['Your_turn']",
      )}
    >
      <span className="col-start-1 row-start-1">{words}</span>
    </span>
  );
}

/**
 * A Session's state in a badge, and with `marks` what it needs and whether it finished: on the
 * sheet's Session row, and on a History row for the Session's newest open.
 */
export function SessionBadges({
  session,
  marks,
}: {
  session: Session | undefined;
  marks: boolean;
}) {
  return (
    <>
      <Badge
        variant={(session?.state ?? "stopped") === "stopped" ? "outline" : "secondary"}
      >
        {sessionLabel(session)}
      </Badge>
      {marks && session?.attention ? (
        <Badge variant="attention">{ATTENTION_WORDS[session.attention]}</Badge>
      ) : null}
      {marks && session?.finished ? <Badge variant="outline">Finished</Badge> : null}
    </>
  );
}
