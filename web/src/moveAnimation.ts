import { type RefObject, useEffect, useLayoutEffect } from "react";

/**
 * A Move carries an Idea's chip from its old Stage to the new one (ticket 127). A chip on another
 * Stage is a new element, so each chip notes where it was as it leaves the board, and the chip
 * that takes its place starts there and slides home with Primer's opening motion. Reduced motion
 * makes that motion 0 ms, so the chip is simply in its new place.
 */

/** How long a chip's last place is worth sliding from: one state update, not a later visit. */
const FRESH_MS = 1000;
/** A dragged chip is already where it was dropped, so it doesn't slide too. */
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

/**
 * Slides the chip in `element` from where Idea `ideaId` last was when its `place` (its Stage, or
 * Done) changes.
 */
export function useMoveAnimation(
  element: RefObject<HTMLElement | null>,
  ideaId: string,
  place: string,
  isDragging: boolean,
): void {
  useEffect(() => {
    if (isDragging) lastDragged.set(ideaId, Date.now());
  }, [ideaId, isDragging]);

  useLayoutEffect(() => {
    const chip = element.current;
    if (!chip) return;
    const was = lastPlace.get(ideaId);
    const now = Date.now();
    const dropped = now - (lastDragged.get(ideaId) ?? 0) < DROPPED_MS;
    if (was && was.place !== place && now - was.at < FRESH_MS && !dropped) {
      const { duration, easing } = openMotion();
      const rect = chip.getBoundingClientRect();
      const dx = was.rect.left - rect.left;
      const dy = was.rect.top - rect.top;
      if (duration > 0 && (dx !== 0 || dy !== 0)) {
        chip.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
          {
            duration,
            easing,
          },
        );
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
