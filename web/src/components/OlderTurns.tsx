import { type RefObject, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { TranscriptPages } from "../transcriptPages";

/** How long a page may take before its Spinner shows (design language 3.3). */
const SPINNER_AFTER_MS = 1000;

/**
 * The place above a Reading view's turns where older ones arrive (ticket 142), shown until
 * the turns reach the conversation's first. Scrolling within a screen of it asks for the page
 * before; a Spinner shows there if the page takes over a second, and if it didn't load, the
 * Owner can ask again. It keeps one height throughout, so nothing below it moves.
 */
export function OlderTurns({
  root,
  earlier,
  onLoad,
}: {
  /** The element that scrolls the turns. */
  root: RefObject<HTMLElement | null>;
  earlier: TranscriptPages["earlier"];
  onLoad: () => void;
}) {
  const slot = useRef<HTMLDivElement>(null);

  // Observed afresh for each page (a new `onLoad`), in case the page added didn't fill the
  // screen and this is still within a screen of the top.
  useEffect(() => {
    if (!slot.current || !root.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoad();
      },
      { root: root.current, rootMargin: "100% 0px 0px 0px" },
    );
    observer.observe(slot.current);
    return () => observer.disconnect();
  }, [root, onLoad]);

  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (earlier !== "loading") return;
    const timer = setTimeout(() => setSlow(true), SPINNER_AFTER_MS);
    return () => clearTimeout(timer);
  }, [earlier]);

  return (
    <div
      ref={slot}
      className="flex h-11 shrink-0 items-center justify-center gap-2 text-muted-foreground text-xs"
    >
      {earlier === "failed" ? (
        <>
          <span role="status">Couldn't load older turns.</span>
          <Button
            variant="ghost"
            size="sm"
            className="pointer-coarse:h-11"
            onClick={onLoad}
          >
            Try again
          </Button>
        </>
      ) : earlier === "loading" && slow ? (
        <Spinner />
      ) : null}
    </div>
  );
}
