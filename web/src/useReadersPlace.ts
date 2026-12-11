import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  atEnd,
  fadeFrom,
  GLIDE_SCREENS,
  glideFrom,
  goToLatestBy,
  goToLatestShows,
  type Scroll,
} from "./follow";
import { motionToken, reducedMotion } from "./motion";

/*
 * Keeps the Owner's place in the Reading view (ticket 142), ported from k-bench's Transcript.
 * The place is kept here rather than left to the browser's scroll anchoring, which WebKit,
 * and so every iPhone browser, doesn't do for a scrolling element; the Reading view turns the
 * browser's off (`overflow-anchor: none`) so every browser behaves as an iPhone does. At the
 * end, within about a line, the view follows Claude Code, and each move there glides rather
 * than jumps (ticket 234); `follow.ts` holds the arithmetic. Anywhere else, Go to latest brings
 * the Owner back, and says when something new landed below (ticket 235).
 */

/**
 * Where the Owner is: on the latest turn, as the view opens, or at `anchor`, an item of a
 * turn (an element under a `data-turn` one) drawn `at` pixels down the content, with `below`
 * pixels of the conversation from its top to the end. A fold's line the Owner just opened or
 * closed is the anchor until the next turn lands (`toggled`); `endNear` says whether the end
 * was still within about a line of the view after the fold changed (ticket 236).
 */
type Place =
  | { stuck: true }
  | {
      stuck: false;
      anchor: Element;
      at: number;
      below: number;
      toggled?: { endNear: boolean };
    };

/**
 * The event a fold's line sends, bubbling, as the Owner taps it, before the fold opens or
 * closes (ticket 236): the Reading view's place then holds that line.
 */
const FOLD_TOGGLED = "kf-fold-toggled";

/** Tells the Reading view around `trigger`, a fold's line, that the Owner is toggling it. */
export function tellFoldToggled(trigger: Element): void {
  trigger.dispatchEvent(new Event(FOLD_TOGGLED, { bubbles: true }));
}

/** How far below where it is laid out `element` is drawn now, part way through a glide or rise. */
function drawnBelow(element: Element | null): number {
  const transform = element ? getComputedStyle(element).transform : "none";
  return !transform || transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
}

/**
 * How far below where they are laid out `element` and what holds it inside `scroller` are
 * drawn now, all told: the content's glide (ticket 234) and the item's own rise as it lands
 * (ticket 237).
 */
function drawnBelowIn(scroller: HTMLElement, element: Element): number {
  let below = 0;
  for (let at: Element | null = element; at && at !== scroller; at = at.parentElement)
    below += drawnBelow(at);
  return below;
}

/**
 * How far down `scroller`'s content `element` is laid out, whatever glide or rise is running,
 * so a place taken mid-rise is where the item comes to rest.
 */
function offsetIn(scroller: HTMLElement, element: Element): number {
  return (
    element.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top +
    scroller.scrollTop -
    drawnBelowIn(scroller, element)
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

/** Where `scroller` is scrolled to, as `follow.ts` reads it. */
function scrollOf(scroller: HTMLElement): Scroll {
  return {
    top: scroller.scrollTop,
    height: contentHeight(scroller),
    viewport: scroller.clientHeight,
  };
}

/** Whether `scroller` is at the end of its content, within about a line (ticket 234). */
function atBottom(scroller: HTMLElement): boolean {
  return atEnd(scrollOf(scroller));
}

/**
 * Whether the browser cut `scroller`'s scroll range from under `last`, where the place was
 * last kept, so that it sits at the new end: the end came up, as when a fold closes there
 * (ticket 236). The Owner can't scroll past the end, so this was no scroll of theirs.
 */
function endCameUp(scroller: HTMLElement, last: number): boolean {
  return (
    scroller.scrollTop < last - 0.5 &&
    scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 1
  );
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
  screens = 1,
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
    : glideFrom(drawn, moved, viewport, screens);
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
  if (!anchor) return { stuck: true };
  const at = offsetIn(scroller, anchor);
  return { stuck: false, anchor, at, below: contentHeight(scroller) - at };
}

/**
 * Cross-fades `content` to where `land` scrolls it, unseen (ticket 235, design language 1.6):
 * out at `close`, the scroll set, and back in at `open`. Only opacity changes, never layout.
 * Returns the fade running, or undefined once landed with nothing left to run.
 */
function crossFade(content: Element, land: () => void): Animation | undefined {
  const out = motionToken("close");
  const back = motionToken("open");
  if (out.duration <= 0) {
    land();
    return undefined;
  }
  const from = Number(getComputedStyle(content).opacity);
  const fading = content.animate([{ opacity: from }, { opacity: 0 }], {
    duration: out.duration,
    easing: out.easing,
    fill: "forwards",
  });
  fading.onfinish = () => {
    land();
    // In before the fade out lets go, so no frame shows it fully seen in between.
    content.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: back.duration,
      easing: back.easing,
    });
    fading.cancel();
  };
  return fading;
}

/** What the Reading view shows of the Owner's place: Go to latest, and whether it's lit. */
export interface LatestReadOut {
  /** Go to latest shows: the end is far, or something new is below. */
  shows: boolean;
  /** Something new landed below while the view didn't follow. */
  newBelow: boolean;
}

const NOTHING_TO_SHOW: LatestReadOut = { shows: false, newBelow: false };

/** What `useReadersPlace` gives the Reading view. */
export interface ReadersPlace extends LatestReadOut {
  /** Goes on the scroller's `onScroll`. */
  onScroll: () => void;
  /**
   * Goes to the latest turn, gliding when near and cross-fading when far, and follows again:
   * Go to latest's tap, and a Send that works (ticket 235).
   */
  goToLatest: () => void;
}

/**
 * Keeps the Owner's place in `scroller`, whose first child holds the turns: on the latest
 * turn until they scroll away from it, and after that on the turn they were reading, as
 * `content` changes (older turns added above) and as turns change height (a fold opens, the
 * screen turns). A new `opened` goes back to the latest turn. Anywhere but the end it says
 * whether Go to latest shows, and whether something new landed below meanwhile.
 */
export function useReadersPlace(
  scroller: RefObject<HTMLElement | null>,
  content: unknown,
  opened: unknown,
): ReadersPlace {
  const place = useRef<Place>({ stuck: true });
  // The glide or cross-fade running now, and whether turns were showing when the place was
  // last kept: the view opening at the latest turn doesn't glide there (ticket 190's).
  const moving = useRef<Move | undefined>(undefined);
  const hadTurns = useRef(false);
  // Where keeping the place last scrolled to. Its own scrolls are reported a frame later,
  // when the turns may have moved again, so they never note a place.
  const scrolledTo = useRef<number | null>(null);
  // Something new landed below while the view didn't follow, and the cross-fade of a far
  // Go to latest while it runs (ticket 235).
  const newBelow = useRef(false);
  const fading = useRef<Animation | undefined>(undefined);
  const [latest, setLatest] = useState<LatestReadOut>(NOTHING_TO_SHOW);

  /** Tells the view whether Go to latest shows; reaching the end clears "new below". */
  const report = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    const scroll = scrollOf(element);
    if (atEnd(scroll)) newBelow.current = false;
    const next = {
      shows: goToLatestShows(scroll, newBelow.current),
      newBelow: newBelow.current,
    };
    setLatest((last) =>
      last.shows === next.shows && last.newBelow === next.newBelow ? last : next,
    );
  }, [scroller]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `opened` is what resets it
  useLayoutEffect(() => {
    place.current = { stuck: true };
    hadTurns.current = false;
    newBelow.current = false;
    setLatest(NOTHING_TO_SHOW);
  }, [opened]);

  /** Keeps the place as the turns change (`landed`) or change height. */
  const keepPlace = useCallback(
    (landed: boolean) => {
      const element = scroller.current;
      if (!element) return;
      const last = scrolledTo.current;
      const cut = last !== null && endCameUp(element, last);
      // The Owner scrolled since the place was last kept, and the turns changed before the
      // scroll was reported, as when a new turn lands just then (ticket 143): where they went
      // is the place, rather than where they were. A scroll range cut from under the place
      // wasn't the Owner's: the place holds, and the end coming up glides (ticket 236).
      if (last !== null && !cut && Math.abs(element.scrollTop - last) >= 1) {
        place.current = atBottom(element) ? { stuck: true } : placeIn(element);
      }
      let now = place.current;
      // A fold's line the Owner toggled holds until a turn lands; then the view follows again
      // if the end was still within about a line, and otherwise keeps the place (ticket 236).
      if (landed && !now.stuck && now.toggled) {
        if (now.toggled.endNear) place.current = now = { stuck: true };
        else now.toggled = undefined;
      }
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
        // Where the end came up short of that, the conversation was drawn lower by the rest:
        // it glides down there from where it was drawn (ticket 236).
        const at = offsetIn(element, now.anchor);
        const wanted = (cut ? last : element.scrollTop) + at - now.at;
        element.scrollTop = wanted;
        const fell = wanted - element.scrollTop;
        const content = element.firstElementChild;
        if (content && fell >= 0.5)
          moving.current = follow(content, -fell, element.clientHeight, moving.current);
        now.at = at;
        // More of the conversation below the place as turns land: something new is there. Older
        // turns landing above, or a fold opening, aren't (only `landed` counts).
        const below = contentHeight(element) - at;
        if (landed && below > now.below + 0.5) newBelow.current = true;
        now.below = below;
        if (now.toggled) now.toggled.endNear = atBottom(element);
      }
      scrolledTo.current = element.scrollTop;
      hadTurns.current = element.querySelector("[data-turn]") !== null;
      report();
    },
    [scroller, report],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: new content is what moves it
  useLayoutEffect(() => keepPlace(true), [content, opened, keepPlace]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => keepPlace(false));
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [scroller, keepPlace]);

  // A fold's line the Owner taps becomes the place, followed or not, before the fold changes
  // (ticket 236).
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const onToggled = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const at = offsetIn(element, event.target);
      place.current = {
        stuck: false,
        anchor: event.target,
        at,
        below: contentHeight(element) - at,
        toggled: { endNear: atBottom(element) },
      };
      scrolledTo.current = element.scrollTop;
    };
    element.addEventListener(FOLD_TOGGLED, onToggled);
    return () => element.removeEventListener(FOLD_TOGGLED, onToggled);
  }, [scroller]);

  const onScroll = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    const last = scrolledTo.current;
    if (last !== null && Math.abs(element.scrollTop - last) < 1) return;
    // The scroll range was cut from under the place, as a fold closing at the end does, and
    // the browser reported it before the place was kept: no scroll of the Owner's.
    if (last !== null && endCameUp(element, last)) {
      keepPlace(false);
      return;
    }
    scrolledTo.current = null;
    // Back at the latest turn it stays there; anywhere else, the place is where they went.
    place.current = atBottom(element) ? { stuck: true } : placeIn(element);
    report();
  }, [scroller, report, keepPlace]);

  const goToLatest = useCallback(() => {
    const element = scroller.current;
    const content = element?.firstElementChild;
    if (!element || !content) return;
    /** Lands on the latest turn and follows from there. */
    const land = () => {
      place.current = { stuck: true };
      newBelow.current = false;
      const was = element.scrollTop;
      element.scrollTop = endOf(element);
      scrolledTo.current = element.scrollTop;
      report();
      return element.scrollTop - was;
    };
    if (goToLatestBy(scrollOf(element), reducedMotion()) === "glide") {
      const moved = land();
      if (moved >= 0.5)
        moving.current = follow(
          content,
          moved,
          element.clientHeight,
          moving.current,
          GLIDE_SCREENS,
        );
      return;
    }
    // Far, or under reduced motion: whatever moves now gives way to the cross-fade.
    if (fading.current?.playState === "running") return;
    moving.current?.animation.cancel();
    moving.current = undefined;
    fading.current = crossFade(content, land);
  }, [scroller, report]);

  return { ...latest, onScroll, goToLatest };
}
