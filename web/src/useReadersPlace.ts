import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";

/*
 * Keeps the Owner's place in the Reading view (ticket 142), ported from k-bench's Transcript.
 * The place is kept here rather than left to the browser's scroll anchoring, which WebKit,
 * and so every iPhone browser, doesn't do for a scrolling element; the Reading view turns the
 * browser's off (`overflow-anchor: none`) so every browser behaves as an iPhone does.
 */

/**
 * Where the Owner is: on the latest turn, as the view opens, or at `anchor`, an item of a
 * turn (an element under a `data-turn` one) drawn `at` pixels down the content.
 */
type Place = { stuck: true } | { stuck: false; anchor: Element; at: number };

/** How far down `scroller`'s content `element` is drawn. */
function offsetIn(scroller: HTMLElement, element: Element): number {
  return (
    element.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top +
    scroller.scrollTop
  );
}

/** Whether `scroller` shows the end of its content. */
function atBottom(scroller: HTMLElement): boolean {
  return scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 2;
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
  // Where keeping the place last scrolled to. Its own scrolls are reported a frame later,
  // when the turns may have moved again, so they never note a place.
  const scrolledTo = useRef<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `opened` is what resets it
  useLayoutEffect(() => {
    place.current = { stuck: true };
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
      element.scrollTop = element.scrollHeight;
    } else if (!now.anchor.isConnected) {
      place.current = placeIn(element);
    } else {
      // Moved by as much as the anchor moved, so a scroll the Owner is making still counts.
      const at = offsetIn(element, now.anchor);
      element.scrollTop += at - now.at;
      now.at = at;
    }
    scrolledTo.current = element.scrollTop;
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
