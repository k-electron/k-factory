import { CircleAlert, RotateCw } from "lucide-react";
import { type RefObject, useEffect, useRef } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { TranscriptPage } from "../../../src/shared/transcript.ts";
import { useSpinnerDue } from "../hooks";
import { type TranscriptSource, useTranscriptPages } from "../transcriptPages";
import { useReadersPlace } from "../useReadersPlace";
import { FieldNoteRoom } from "./ComposeField";
import { GoToLatest } from "./GoToLatest";
import { OlderTurns } from "./OlderTurns";
import { TranscriptItemView } from "./TranscriptItem";

type Notice = { title: string; description: string; retry?: true };

/** Why a Transcript can't show, in the Owner's words. */
const NOTICES: Record<Exclude<TranscriptPage["status"], "ok" | "changed">, Notice> = {
  restart: {
    title: "Carry on this Session to read its conversation",
    description:
      "It started before k-factory followed its conversation. Its TUI view still works.",
  },
  unreadable: {
    title: "The conversation can't be read",
    description: "Its TUI view still shows it.",
  },
};

/** A past conversation's file that went, read from Recover: there is no terminal to show it. */
const PAST_UNREADABLE: Notice = {
  title: "The conversation can't be read",
  description:
    "Its Transcript was moved or deleted. If Claude Code can't find the conversation either, Carry on starts a new one.",
};

const NOT_LOADED: Notice = {
  title: "The conversation didn't load",
  description: "The Host couldn't be asked for it.",
  retry: true,
};

/**
 * A Session's Chat view (ticket 141): its Transcript as a web page, the Owner's messages and
 * Claude's replies as Markdown, the rest folded, opening at the latest turns. Older turns load
 * above as the Owner scrolls up, and the turn being read stays where it is (ticket 142). New
 * turns land below as Claude Code writes them: at the bottom the view follows them, scrolled
 * up it holds the Owner's place (ticket 143), and Go to latest brings them back (ticket 235).
 * A past conversation, read from Recover, doesn't grow and has no Compose field under it
 * (ticket 267): the same view, read only.
 */
export function ChatView({
  source,
  latest,
}: {
  /** Memoised: a new source reads afresh. One with no `live` is a past conversation. */
  source: TranscriptSource;
  /**
   * Where the view puts its go-to-latest action, for the Session page to call once a Send
   * works (ticket 235): the Compose field knows nothing of scrolling.
   */
  latest?: RefObject<(() => void) | null>;
}) {
  const page = useTranscriptPages(source);
  const past = source.live === undefined;
  const scroller = useRef<HTMLElement>(null);
  const place = useReadersPlace(scroller, page.turns, page.reloads);
  const { goToLatest } = place;

  useEffect(() => {
    if (!latest) return;
    latest.current = goToLatest;
    return () => {
      latest.current = null;
    };
  }, [latest, goToLatest]);

  const notice =
    page.status === "failed"
      ? NOT_LOADED
      : page.status === "ok" || page.status === "loading"
        ? undefined
        : past && page.status === "unreadable"
          ? PAST_UNREADABLE
          : NOTICES[page.status];

  return (
    // The browser's own scroll anchoring is off, as WebKit has none here: the view keeps the
    // Owner's place itself (useReadersPlace).
    <>
      <section
        ref={scroller}
        aria-label="Chat view"
        aria-busy={page.status === "loading" || undefined}
        onScroll={place.onScroll}
        className="absolute inset-0 overflow-y-auto overscroll-contain bg-background [overflow-anchor:none]"
      >
        <div
          // A live Session's view switch floats over the top right (ADR 0069): its room is kept
          // at the top, so the first turn and a Try again are never under it.
          className={cn(
            "mx-auto flex max-w-3xl flex-col gap-5 px-3 pb-4 text-sm",
            past ? "pt-4" : "pt-15 pointer-coarse:pt-17",
          )}
        >
          {page.status === "ok" && page.turns.length > 0 && !page.atStart ? (
            <OlderTurns
              root={scroller}
              earlier={page.earlier}
              onLoad={page.loadEarlier}
            />
          ) : null}
          {notice ? (
            <Alert>
              <CircleAlert />
              <AlertTitle>{notice.title}</AlertTitle>
              <AlertDescription>
                {notice.description}
                {notice.retry ? (
                  // What failed and the next step (design language 3.3, 4): a read again.
                  <Button
                    variant="outline"
                    className="mt-1 pointer-coarse:h-11"
                    onClick={page.retry}
                  >
                    <RotateCw /> Retry
                  </Button>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : page.status === "loading" ? (
            <TurnsSkeleton />
          ) : page.status === "ok" && page.turns.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Claude Code hasn't written anything yet</EmptyTitle>
                <EmptyDescription>
                  Its turns show here as they land. Write below to start.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : page.status === "ok" ? (
            page.turns.map((turn, at) => (
              // Keyed by place from the latest page's first turn, which older turns added above
              // don't change, and by reload, since a reload shows another conversation.
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: turns have no id of their own.
                key={`${page.reloads} ${at - page.older}`}
                data-turn
                // Turns are grouped by space, 20 px apart with no rule, their items 8 px apart
                // (ticket 237). Each item rises 8 px as it fades in as it lands: on opening,
                // above as older turns load, and below as Claude Code writes them, the Owner's
                // own message coming up from the field's side (ticket 143, design language 1.6).
                // Under reduced motion it only fades (index.css).
                className="flex flex-col gap-2 *:animate-in *:fade-in *:slide-in-from-bottom-2 *:duration-(--motion-open-duration) *:ease-(--motion-open-easing)"
              >
                {turn.items.map((item, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: items have no id of their own.
                  <TranscriptItemView key={i} item={item} />
                ))}
              </div>
            ))
          ) : null}
          {/* The foot keeps room for the note over the Compose field (ticket 234). */}
          {past ? null : <FieldNoteRoom className="shrink-0" />}
        </div>
      </section>
      {/* Over the conversation, after it in focus order and before the Compose field; never
        while it loads or can't show (ticket 235). */}
      <GoToLatest
        shows={place.shows && page.status === "ok" && page.turns.length > 0}
        newBelow={place.newBelow}
        onGo={goToLatest}
      />
    </>
  );
}

/**
 * The Chat view's first page while it is slow (ticket 480, Storyboard 2's Loading row): three
 * turns' shapes, each the Owner's message and a reply, as the layout is known. It shows after a
 * second and not before (design language 2.2), so a quick page arrives with nothing in between.
 */
function TurnsSkeleton() {
  const due = useSpinnerDue(true);
  if (!due) return null;
  return (
    <div aria-hidden className="flex flex-col gap-5">
      {[0, 1, 2].map((turn) => (
        <div key={turn} className="flex flex-col gap-2">
          <Skeleton className="h-9 w-2/3 self-end rounded-lg" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      ))}
    </div>
  );
}
