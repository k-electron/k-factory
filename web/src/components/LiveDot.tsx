import { useEffect, useLayoutEffect, useRef } from "react";
import type { SessionAttention } from "../../../src/shared/api.ts";
import { usePauseWhenUnseen } from "../decoration";

/** The ripple's keyframes in index.css, a 2 s loop. */
const RIPPLE = "decor-ripple";

/**
 * Puts every playing ripple in and on `element` on the document timeline's clock: started at its
 * origin, so each is as far through its 2 s loop as every other, wherever and whenever it began
 * (ticket 242). Only a playing one is moved: setting a paused one's start time would set it
 * playing for good, past `animation-play-state`.
 */
function keepTime(element: HTMLElement) {
  for (const animation of element.getAnimations({ subtree: true })) {
    if ((animation as CSSAnimation).animationName !== RIPPLE) continue;
    if (animation.playState === "running" && animation.startTime !== 0)
      animation.startTime = 0;
  }
}

/**
 * A Session's dot (design language 1.7): filled while it runs, a ring once its Idea is Done and
 * the Session is kept (Finished). While it is Working, Claude Code at work on a turn and needing
 * nothing from the Owner, a ring in the Live colour ripples out of it, the way Figma shows a
 * collaborator present (tickets 242 and 354, 3.12); once the turn is the Owner's, the dot rests.
 * Every ripple on screen keeps one clock, so several running Sessions pulse together; a ripple
 * rests while unseen and doesn't run under reduced motion, and the dot itself always shows. A
 * Session that waits or rang the bell keeps its icon and gets no motion (principle 18).
 */
export function LiveDot({
  finished = false,
  attention = null,
  working,
}: {
  finished?: boolean;
  /** What the Session needs from the Owner, if anything. */
  attention?: SessionAttention | null;
  /** Whether Claude Code is at work on a turn, rather than having handed it back (ticket 354). */
  working: boolean;
}) {
  const dot = useRef<HTMLSpanElement>(null);
  const ripples = working && !finished && attention === null;
  usePauseWhenUnseen(dot);
  // In time from its first frame, before it is painted.
  useLayoutEffect(() => {
    if (ripples && dot.current) keepTime(dot.current);
  }, [ripples]);
  // And again whenever a ripple starts (reduced motion turned off) or plays on after a rest.
  useEffect(() => {
    const element = dot.current;
    if (!element || !ripples) return;
    const again = () => keepTime(element);
    element.addEventListener("animationstart", again);
    const rests = new MutationObserver(again);
    rests.observe(element, { attributes: true, attributeFilter: ["data-decor-unseen"] });
    return () => {
      element.removeEventListener("animationstart", again);
      rests.disconnect();
    };
  }, [ripples]);
  return (
    <span
      ref={dot}
      aria-hidden
      data-slot="live-dot"
      data-finished={finished || undefined}
      className={
        ripples
          ? "decor-ripple size-2 shrink-0 rounded-full bg-status-live"
          : "size-2 shrink-0 rounded-full bg-status-live data-finished:bg-transparent data-finished:ring-2 data-finished:ring-status-done"
      }
    />
  );
}
