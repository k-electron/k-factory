import { type RefObject, useEffect, useRef } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import type { TranscriptPage } from "../../../src/shared/transcript.ts";
import { useTranscriptPages } from "../transcriptPages";
import { useReadersPlace } from "../useReadersPlace";
import { GoToLatest } from "./GoToLatest";
import { OlderTurns } from "./OlderTurns";
import { TranscriptItemView } from "./TranscriptItem";

type Notice = { title: string; description: string };

/** Why a Transcript can't show, in the Owner's words. */
const NOTICES: Record<Exclude<TranscriptPage["status"], "ok" | "changed">, Notice> = {
  restart: {
    title: "Restart this Session to read its conversation",
    description:
      "It started before k-factory followed its conversation. Its terminal still works.",
  },
  unreadable: {
    title: "The conversation can't be read",
    description: "Its terminal still shows it.",
  },
};

const NOT_LOADED: Notice = {
  title: "The conversation didn't load",
  description: "Check the connection and try again.",
};

/**
 * A Session's Reading view (ticket 141): its Transcript as a web page, the Owner's messages and
 * Claude's replies as Markdown, the rest folded, opening at the latest turns. Older turns load
 * above as the Owner scrolls up, and the turn being read stays where it is (ticket 142). New
 * turns land below as Claude Code writes them: at the bottom the view follows them, scrolled
 * up it holds the Owner's place (ticket 143), and Go to latest brings them back (ticket 235).
 */
export function ReadingView({
  sessionId,
  latest,
}: {
  sessionId: string;
  /**
   * Where the view puts its go-to-latest action, for the Session page to call once a Send
   * works (ticket 235): the Compose field knows nothing of scrolling.
   */
  latest?: RefObject<(() => void) | null>;
}) {
  const page = useTranscriptPages(sessionId);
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
        : NOTICES[page.status];

  return (
    // The browser's own scroll anchoring is off, as WebKit has none here: the view keeps the
    // Owner's place itself (useReadersPlace).
    <>
      <section
        ref={scroller}
        aria-label="Reading view"
        onScroll={place.onScroll}
        className="absolute inset-0 overflow-y-auto overscroll-contain bg-background [overflow-anchor:none]"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-3 py-4 text-sm">
          {page.status === "ok" && page.turns.length > 0 && !page.atStart ? (
            <OlderTurns
              root={scroller}
              earlier={page.earlier}
              onLoad={page.loadEarlier}
            />
          ) : null}
          {notice ? (
            <Alert>
              <AlertTitle>{notice.title}</AlertTitle>
              <AlertDescription>{notice.description}</AlertDescription>
            </Alert>
          ) : page.status === "loading" ? (
            <Spinner className="self-center" />
          ) : page.status === "ok" && page.turns.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No messages yet</EmptyTitle>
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
          {/* Room at the foot for one line of the note over the Compose field, kept at all
            times, so it never covers the last words and nothing moves as it comes and goes
            (ticket 234). Sized as the note is, a line of text high, and never drawn. */}
          <div aria-hidden className="invisible shrink-0 border-t py-1 text-sm">
            {"\u00a0"}
          </div>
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
