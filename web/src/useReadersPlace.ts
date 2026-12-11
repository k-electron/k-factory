import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { atEnd, fadeFrom, glideFrom } from "./follow";
import { motionToken, reducedMotion } from "./motion";

/*
 * Keeps the Owner's place in the Reading view (ticket 142), ported from k-bench's Transcript.
 * The place is kept here rather than left to the browser's scroll anchoring, which WebKit,
 * and so every iPhone browser, doesn't do for a scrolling element; the Reading view turns the
 * browser's off (`overflow-anchor: none`) so every browser behaves as an iPhone does. At the
 * end, within about a line, the view follows Claude Code, and each move there glides rather
 * than jumps (ticket 234); `follow.ts` holds the arithmetic.
 */

/**
 * Where the Owner is: on the latest turn, as the view opens, or at `anchor`, an item of a
 * turn (an element under a `data-turn` one) drawn `at` pixels down the content.
 */
type Place = { stuck: true } | { stuck: false; anchor: Element; at: number };

/** How far below where it is laid out `element` is drawn now, part way through a glide. */
function drawnBelow(element: Element | null): number {
  const transform = element ? getComputedStyle(element).transform : "none";
  return !transform || transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
}

/** How far down `scroller`'s content `element` is laid out, a glide running or not. */
function offsetIn(scroller: HTMLElement, element: Element): number {
  return (
    element.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top +
    scroller.scrollTop -
    drawnBelow(scroller.firstElementChild)
  );
}

/**
 * How tall `scroller`'s content is laid out. Its `scrollHeight` also counts the room a glide
 * takes below the end while it runs, which isn't where the end is.
 */
function contentHeight(scroller: HTMLElement): number {
  const content = scroller.firstElementChild;
  return content instanceof HTMLElement
    ? content.offsetTop + content.offsetHeight
    : scroller.scrollHeight;
}

/** Where the end of `scroller`'s content is reached: its scrollTop there. */
function endOf(scroller: HTMLElement): number {
  return Math.max(0, contentHeight(scroller) - scroller.clientHeight);
}

/** Whether `scroller` is at the end of its content, within about a line (ticket 234). */
function atBottom(scroller: HTMLElement): boolean {
  return atEnd({
    top: scroller.scrollTop,
    height: contentHeight(scroller),
    viewport: scroller.clientHeight,
  });
}

/** A glide or cross-fade of the content, and whether it began in the frame being drawn. */
interface Move {
  animation: Animation;
  thisFrame: boolean;
  /** Where it starts: px below for a glide, an opacity for a cross-fade. */
  from: number;
}

/**
 * Moves `content`, which `moved` px up at once as the view followed the end, from where it was
 * drawn (ticket 234, design language 1.6): it glides home by transform at `open`, or under
 * reduced motion cross-fades in at `close`. A move still running is retargeted from where it is
 * drawn; one begun in this same frame takes the new move into its own start, so a turn growing
 * in steps makes one glide a frame.
 */
function follow(
  content: Element,
  moved: number,
  viewport: number,
  last: Move | undefined,
): Move | undefined {
  const reduce = reducedMotion();
  const { duration, easing } = motionToken(reduce ? "close" : "open");
  if (duration <= 0) return undefined;
  const running = last?.animation.playState === "running" ? last : undefined;
  const sameFrame = running?.thisFrame ? running : undefined;
  const drawn =
    sameFrame?.from ??
    (reduce ? Number(getComputedStyle(content).opacity) : drawnBelow(content));
  const from = reduce
    ? fadeFrom(drawn, moved, viewport)
    : glideFrom(drawn, moved, viewport);
  const frames = reduce
    ? [{ opacity: from }, { opacity: 1 }]
    : [{ transform: `translateY(${from}px)` }, { transform: "none" }];
  if (sameFrame) {
    (sameFrame.animation.effect as KeyframeEffect).setKeyframes(frames);
    sameFrame.from = from;
    return sameFrame;
  }
  running?.animation.cancel();
  const move: Move = {
    animation: content.animate(frames, { duration, easing }),
    thisFrame: true,
    from,
  };
  requestAnimationFrame(() => {
    move.thisFrame = false;
  });
  return move;
}

/** The Owner's place in `scroller`: the first item of a turn still in view at its top. */
function placeIn(scroller: HTMLElement): Place {
  const top = scroller.getBoundingClientRect().top;
  const inView = (element: Element) => element.getBoundingClientRect().bottom > top;
  const turn = [...scroller.querySelectorAll("[data-turn]")].find(inView);
  const anchor = turn && ([...turn.children].find(inView) ?? turn);
  return anchor
    ? { stuck: false, anchor, at: offsetIn(scroller, anchor) }
    : { stuck: true };
}

/**
 * Keeps the Owner's place in `scroller`, whose first child holds the turns: on the latest
 * turn until they scroll away from it, and after that on the turn they were reading, as
 * `content` changes (older turns added above) and as turns change height (a fold opens, the
 * screen turns). A new `opened` goes back to the latest turn. The returned handler goes on
 * the scroller's `onScroll`.
 */
export function useReadersPlace(
  scroller: RefObject<HTMLElement | null>,
  content: unknown,
  opened: unknown,
): () => void {
  const place = useRef<Place>({ stuck: true });
  // The glide or cross-fade running now, and whether turns were showing when the place was
  // last kept: the view opening at the latest turn doesn't glide there (ticket 190's).
  const moving = useRef<Move | undefined>(undefined);
  const hadTurns = useRef(false);
  // Where keeping the place last scrolled to. Its own scrolls are reported a frame later,
  // when the turns may have moved again, so they never note a place.
  const scrolledTo = useRef<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `opened` is what resets it
  useLayoutEffect(() => {
    place.current = { stuck: true };
    hadTurns.current = false;
  }, [opened]);

  const keepPlace = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    // The Owner scrolled since the place was last kept, and the turns changed before the
    // scroll was reported, as when a new turn lands just then (ticket 143): where they went
    // is the place, rather than where they were.
    if (
      scrolledTo.current !== null &&
      Math.abs(element.scrollTop - scrolledTo.current) >= 1
    ) {
      place.current = atBottom(element) ? { stuck: true } : placeIn(element);
    }
    const now = place.current;
    if (now.stuck) {
      const was = element.scrollTop;
      element.scrollTop = endOf(element);
      const moved = element.scrollTop - was;
      const content = element.firstElementChild;
      if (content && hadTurns.current && moved >= 0.5)
        moving.current = follow(content, moved, element.clientHeight, moving.current);
    } else if (!now.anchor.isConnected) {
      place.current = placeIn(element);
    } else {
      // Moved by as much as the anchor moved, so a scroll the Owner is making still counts.
      const at = offsetIn(element, now.anchor);
      element.scrollTop += at - now.at;
      now.at = at;
    }
    scrolledTo.current = element.scrollTop;
    hadTurns.current = element.querySelector("[data-turn]") !== null;
  }, [scroller]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: new content is what moves it
  useLayoutEffect(keepPlace, [content, opened, keepPlace]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(keepPlace);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [scroller, keepPlace]);

  return useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    if (
      scrolledTo.current !== null &&
      Math.abs(element.scrollTop - scrolledTo.current) < 1
    ) {
      return;
    }
    scrolledTo.current = null;
    // Back at the latest turn it stays there; anywhere else, the place is where they went.
    place.current = atBottom(element) ? { stuck: true } : placeIn(element);
  }, [scroller]);
}
