import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

/**
 * A Move carries an Idea's chip from its old Stage to the new one (ticket 127). A chip on another
 * Stage is a new element, so each chip notes where it was as it leaves the board, and the chip
 * that takes its place starts there and slides home with Primer's opening motion. Reduced motion
 * makes that motion 0 ms, so the chip is simply in its new place.
 */

/** How long a chip's last place is worth sliding from: one state update, not a later visit. */
const FRESH_MS = 1000;
/** A chip dropped this recently is already where it was dropped, so it doesn't slide too. */
const DROPPED_MS = 3000;

const lastPlace = new Map<string, { place: string; rect: DOMRect; at: number }>();
const lastDragged = new Map<string, number>();

function openMotion(): { duration: number; easing: string } {
  const style = getComputedStyle(document.documentElement);
  return {
    duration: Number.parseFloat(style.getPropertyValue("--motion-open-duration")) || 0,
    easing: style.getPropertyValue("--motion-open-easing").trim() || "ease-out",
  };
}

/** Forgets what is too old to slide from, so the notes don't outlive the Moves they serve. */
function forgetStale(now: number) {
  for (const [id, was] of lastPlace) if (now - was.at >= FRESH_MS) lastPlace.delete(id);
  for (const [id, at] of lastDragged) if (now - at >= DROPPED_MS) lastDragged.delete(id);
}

/**
 * Slides the chip in `element` from where Idea `ideaId` last was when its `place` (its Stop:
 * the Idea queue, a Stage or Done, as the place picker names it) changes.
 */
export function useMoveAnimation(
  element: RefObject<HTMLElement | null>,
  ideaId: string,
  place: string,
  isDragging: boolean,
): void {
  // Noted as a drag starts and again as it ends, so a long hold still counts as a drop.
  const wasDragging = useRef(false);
  useEffect(() => {
    if (isDragging || wasDragging.current) lastDragged.set(ideaId, Date.now());
    wasDragging.current = isDragging;
    // A chip can leave the board mid-drop, before its drag has ended.
    return () => {
      if (wasDragging.current) lastDragged.set(ideaId, Date.now());
    };
  }, [ideaId, isDragging]);

  useLayoutEffect(() => {
    const chip = element.current;
    if (!chip) return;
    const now = Date.now();
    forgetStale(now);
    const was = lastPlace.get(ideaId);
    const dropped = now - (lastDragged.get(ideaId) ?? 0) < DROPPED_MS;
    if (was && was.place !== place && now - was.at < FRESH_MS && !dropped) {
      const { duration, easing } = openMotion();
      const rect = chip.getBoundingClientRect();
      const dx = was.rect.left - rect.left;
      const dy = was.rect.top - rect.top;
      if (duration > 0 && (dx !== 0 || dy !== 0)) {
        // With reduced motion the chip fades in where it lands rather than sliding there.
        const frames = matchMedia("(prefers-reduced-motion: reduce)").matches
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }];
        chip.animate(frames, { duration, easing });
      }
    }
    lastPlace.delete(ideaId);
    // Runs as the chip leaves the board, while it is still where it was.
    return () => {
      if (chip.isConnected) {
        lastPlace.set(ideaId, {
          place,
          rect: chip.getBoundingClientRect(),
          at: Date.now(),
        });
      }
    };
  }, [element, ideaId, place]);
}
