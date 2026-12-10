import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import type { TranscriptPage } from "../../../src/shared/transcript.ts";
import { api } from "../api";
import { TranscriptItemView } from "./TranscriptItem";

/** Why a Transcript can't show, in the Owner's words. */
const NOTICES: Record<Exclude<TranscriptPage["status"], "ok">, [string, string]> = {
  restart: [
    "Restart this Session to read its conversation",
    "It started before k-factory followed its conversation. Its terminal still works.",
  ],
  unreadable: ["The conversation can't be read", "Its terminal still shows it."],
  changed: [
    "The conversation changed",
    "Switch to the terminal and back to read it again.",
  ],
};

/**
 * A Session's Reading view (ticket 141): its Transcript as a web page, the Owner's messages and
 * Claude's replies as Markdown, the rest folded, opening at the latest turns.
 */
export function ReadingView({ sessionId }: { sessionId: string }) {
  const [page, setPage] = useState<TranscriptPage>();
  const [failed, setFailed] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    api
      .transcript(sessionId)
      .then((answer) => live && setPage(answer))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [sessionId]);

  // Opens at the latest turns.
  useEffect(() => {
    if (page?.status === "ok") end.current?.scrollIntoView({ block: "end" });
  }, [page]);

  const notice = failed
    ? (["The conversation didn't load", "Check the connection and try again."] as const)
    : page && page.status !== "ok"
      ? NOTICES[page.status]
      : undefined;

  return (
    <section
      aria-label="Reading view"
      className="absolute inset-0 overflow-y-auto overscroll-contain bg-background"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-3 py-4 text-sm">
        {notice ? (
          <Alert>
            <AlertTitle>{notice[0]}</AlertTitle>
            <AlertDescription>{notice[1]}</AlertDescription>
          </Alert>
        ) : page === undefined ? (
          <Spinner className="self-center" />
        ) : page.status === "ok" && page.turns.length === 0 ? (
          <p className="text-center text-muted-foreground">No messages yet</p>
        ) : page.status === "ok" ? (
          page.turns.map((turn, at) => (
            // A page's turns only grow at its end, so their places are stable.
            // biome-ignore lint/suspicious/noArrayIndexKey: turns have no id of their own.
            <div key={at} className="flex flex-col gap-2 border-b pb-3 last:border-b-0">
              {turn.items.map((item, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: items have no id of their own.
                <TranscriptItemView key={i} item={item} />
              ))}
            </div>
          ))
        ) : null}
        <div ref={end} />
      </div>
    </section>
  );
}
