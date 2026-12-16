import {
  type CSSProperties,
  type PointerEvent,
  type RefObject,
  useEffect,
  useState,
} from "react";
import type { MotionToken } from "./designLanguage.ts";
import { motionToken } from "./motion.ts";

/**
 * The shared helpers of decoration (ticket 239, ADR 0046, design language 1.6 and 3.12). The
 * classes they go with (`decor-rise`, `decor-ripple` and the rest) are in `index.css`.
 */

/** How far apart a staggered list's items rise in (a behaviour constant, not a token). */
export const STAGGER_STEP_MS = 40;
/** How many steps a stagger takes at most: the seventh item on arrives with the sixth. */
export const STAGGER_STEPS = 6;
/** Room for the first frame of an entrance to start after its page is drawn. */
const ENTRANCE_SLACK_MS = 100;

/**
 * The longest a first draw waits for an entrance shown but not yet run, however late a busy
 * phone starts it (issue 713): one that never starts doesn't keep it forever.
 */
const ENTRANCE_CAP_MS = 5000;

/**
 * What an entrance waits for before its first step: a sheet's sections rise once the sheet has
 * slid up, at `open` (ticket 243). Give the same to `useFirstDraw` and to `stagger`.
 */
export interface EntranceAfter {
  after?: MotionToken;
}

/** The entrances (`decor-` animations and their reduced-motion fade) still to run out. */
function entrancesRunning(): Animation[] {
  if (typeof document.getAnimations !== "function") return [];
  return document.getAnimations().filter((each) => {
    const name = (each as CSSAnimation).animationName ?? "";
    const end = Number(each.effect?.getComputedTiming().endTime);
    return (
      /^(decor-|motion-fade-in$)/.test(name) &&
      each.playState !== "finished" &&
      Number.isFinite(end)
    );
  });
}

/** What enters on a first draw, and the animations it runs, its reduced-motion fade included. */
const ENTRANCE = ".decor-rise, .decor-grow-x, .decor-grow-y";
const ENTRANCE_NAME = /^(decor-rise|decor-grow-x|decor-grow-y|motion-fade-in)$/;

/** Each entrance element whose entrance has run, ended or cut, since it last started. */
const ran = new WeakSet<Element>();

/** The entrance element an animation event is about, if it is one. */
function entranceOf(event: Event): Element | undefined {
  const name = (event as AnimationEvent).animationName;
  if (name && !ENTRANCE_NAME.test(name)) return undefined;
  const target = event.target;
  return target instanceof Element && target.matches(ENTRANCE) ? target : undefined;
}

if (typeof document !== "undefined") {
  document.addEventListener(
    "animationstart",
    (event) => {
      const entrance = entranceOf(event);
      if (entrance) ran.delete(entrance);
    },
    true,
  );
  for (const type of ["animationend", "animationcancel"])
    document.addEventListener(
      type,
      (event) => {
        const entrance = entranceOf(event);
        if (entrance) ran.add(entrance);
      },
      true,
    );
}

/**
 * The entrance elements shown whose entrance hasn't run yet. Read from the elements, not the
 * browser's list of animations, which WebKit under load can fill late (issue 713).
 */
function entrancesWaiting(): Element[] {
  return [...document.querySelectorAll(ENTRANCE)].filter(
    (each) =>
      !ran.has(each) &&
      getComputedStyle(each).animationName !== "none" &&
      (each.checkVisibility?.() ?? true),
  );
}

/**
 * True on a page's or sheet's first draw until its entrance has run, then false for good, so a
 * refresh from the Host, a poll or any other re-render starts no entrance (rule 11). Put
 * `decor-rise` (or `decor-grow-x`, `decor-grow-y`) on what enters while it is true. What rises
 * is in its place and tappable from the first frame: only its picture moves.
 */
export function useFirstDraw({ after }: EntranceAfter = {}): boolean {
  const [first, setFirst] = useState(true);
  useEffect(() => {
    const longest =
      (after ? motionToken(after).duration : 0) +
      motionToken("reveal").duration +
      STAGGER_STEP_MS * (STAGGER_STEPS - 1) +
      ENTRANCE_SLACK_MS;
    // The entrances start on the first frame, which a busy phone may paint late: their time
    // counts from there, and one still running then (WebKit can start a sheet's well after its
    // first frame, issue 683) is waited for, so none is cut short.
    // An entrance shown but not yet run is waited for too, though the browser hasn't listed it
    // (issue 713), up to a cap for one that never starts.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cap: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const stopWaiting = () => {
      clearTimeout(cap);
      document.removeEventListener("animationend", settle, true);
      document.removeEventListener("animationcancel", settle, true);
    };
    const end = () => {
      if (gone) return;
      gone = true;
      stopWaiting();
      setFirst(false);
    };
    const waited = () => !gone && entrancesWaiting().length === 0;
    function settle() {
      if (!waited()) return;
      const running = entrancesRunning();
      if (running.length === 0) end();
      // Each listed once: what is still shown and not yet run after them is the events' to tell.
      else
        void Promise.allSettled(running.map((each) => each.finished)).then(() => {
          if (waited()) end();
        });
    }
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        document.addEventListener("animationend", settle, true);
        document.addEventListener("animationcancel", settle, true);
        cap = setTimeout(end, ENTRANCE_CAP_MS);
        settle();
      }, longest);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      stopWaiting();
    };
  }, [after]);
  return first;
}

/**
 * The style that delays the entrance of the item at `index` by its place: 40 ms a step, six
 * steps at most, so a list is in place within 700 ms. With `after`, the first step waits for that
 * token's duration too. Under reduced motion the delay is dropped and everything fades in
 * together (index.css).
 */
export function stagger(index: number, { after }: EntranceAfter = {}): CSSProperties {
  const step = `${Math.min(Math.max(0, index), STAGGER_STEPS - 1) * STAGGER_STEP_MS}ms`;
  return {
    "--decor-delay": after ? `calc(var(--motion-${after}-duration) + ${step})` : step,
  } as CSSProperties;
}

/**
 * Pauses the loops on and in the element `ref` holds while the page is hidden or the element
 * is off-screen, by marking it `data-decor-unseen` (rule 13): a loop nobody sees costs the
 * phone nothing. Under reduced motion the loops don't run at all (index.css).
 */
export function usePauseWhenUnseen(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let onScreen = true;
    const update = () =>
      element.toggleAttribute(
        "data-decor-unseen",
        document.visibilityState === "hidden" || !onScreen,
      );
    update();
    document.addEventListener("visibilitychange", update);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? undefined
        : // Chromium calls an element that a scrolling ancestor clips to nothing (scrolled up
          // under the TopBar, still inside the window) intersecting, at a ratio of 0; a
          // threshold above 0 counts it off-screen (ticket 240).
          new IntersectionObserver(
            (entries) => {
              for (const entry of entries) onScreen = entry.isIntersecting;
              update();
            },
            { threshold: 0.01 },
          );
    observer?.observe(element);
    return () => {
      document.removeEventListener("visibilitychange", update);
      observer?.disconnect();
    };
  }, [ref]);
}

const release = (event: PointerEvent<HTMLElement>) =>
  event.currentTarget.removeAttribute("data-decor-pressed");

/**
 * The handlers that hold `data-decor-pressed` on a `decor-press` surface while a finger or pen is
 * down on it (ticket 240). A phone's browser shows `:active` for a touch late or not at all
 * (Safari only with a touch listener), so the press shows from the first touch this way. A
 * scroll that starts on the surface cancels the pointer, and the press lets go.
 */
export const pressHandlers = {
  onPointerDown: (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse")
      event.currentTarget.setAttribute("data-decor-pressed", "");
  },
  onPointerUp: release,
  onPointerCancel: release,
  onPointerLeave: release,
};

/** Where something that comes and goes is: on the page, fading out of it, or gone. */
export type Presence = "shown" | "leaving" | "gone";

/**
 * Keeps what `shown` no longer holds on the page for `close` while it fades out (ticket 248):
 * "leaving" then, "gone" after. Draw it out of the flow while it leaves (`decor-leave`), so what
 * takes its place moves nothing, and keep it at the same place in the tree, so it isn't drawn
 * afresh.
 */
export function usePresence(shown: boolean): Presence {
  const [was, setWas] = useState(shown);
  const [leaving, setLeaving] = useState(false);
  if (was !== shown) {
    setWas(shown);
    setLeaving(!shown);
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), motionToken("close").duration);
    return () => clearTimeout(timer);
  }, [leaving]);
  return shown ? "shown" : leaving ? "leaving" : "gone";
}
