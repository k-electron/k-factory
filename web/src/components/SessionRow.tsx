import { RotateCcw, Square, TerminalSquare } from "lucide-react";
import type { CSSProperties } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Session } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { type AppState, api } from "../api";
import { ATTENTION_WORDS } from "../attention";
import {
  canCarryOn,
  endingWords,
  NOT_FOUND_WORDS,
  sessionLabel,
  useCarryOn,
} from "../ending";
import { useLatestReply } from "../latestReply";
import { placeLabel } from "../place";
import { followLink, navigate, routePath } from "../route";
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
  className,
  style,
}: {
  session: Session;
  stages: AppState["stages"];
  className?: string;
  style?: CSSProperties;
}) {
  const reply = useLatestReply(session);
  const carrying = useCarryOn(session.id);
  const stopping = useAction();
  const { state } = session;
  const waiting = session.attention === "waiting";
  const why =
    session.ending && canCarryOn(session.ending) ? endingWords(session.ending) : "";
  const reading = { page: "terminal", sessionId: session.id, view: "reading" } as const;
  const idea = session.ideaId ?? undefined;
  return (
    <section
      aria-label="Session"
      className={cn("grid gap-2 rounded-[10px] bg-shade-band p-3", className)}
      style={style}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <SessionBadges session={session} marks />
        <span className="min-w-0 max-w-full truncate">
          Session at {placeLabel(stages, session.stageId)} · {session.launch.model}
        </span>
      </div>
      {state === "running" ? <ContextFill reading={session.context} /> : null}
      {session.conversationNotFound ? (
        <p className="text-muted-foreground text-sm">{NOT_FOUND_WORDS}</p>
      ) : null}
      {why ? <p className="text-muted-foreground text-sm">{why}</p> : null}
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
        {canCarryOn(session.ending) ? (
          <Callout error={carrying.error}>
            <HostButton
              variant="outline"
              className="pointer-coarse:h-11"
              disabled={carrying.busy}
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
                aria-label={state === "running" ? "Stop Session" : "Close Session"}
                disabled={stopping.busy}
                onClick={() => void stopping.run(() => api.stopSession(session.id))}
              >
                <Square />
              </HostButton>
            </Callout>
            <Button
              variant="outline"
              className="pointer-coarse:h-11"
              onClick={() =>
                navigate(
                  waiting
                    ? { page: "terminal", sessionId: session.id, view: "terminal" }
                    : { page: "terminal", sessionId: session.id },
                  null,
                  idea,
                )
              }
            >
              <TerminalSquare /> {waiting ? "Answer" : "Open Session"}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

/** A reply's Markdown read as plain lines: its marks dropped, so three lines say the most. */
export function plainOf(text: string): string {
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
        <Badge
          variant="outline"
          className="border-status-attention text-status-attention"
        >
          {ATTENTION_WORDS[session.attention]}
        </Badge>
      ) : null}
      {marks && session?.finished ? <Badge variant="outline">Finished</Badge> : null}
    </>
  );
}
