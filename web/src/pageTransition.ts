import { flushSync } from "react-dom";
import { reducedMotion } from "./motion.ts";

/**
 * How a page change moves (ticket 189, design language 1.6 rule 5): one View Transition, in
 * which the old page slides out and the new one in, forward one way and back the other, while
 * the TopBar stays put. Where the browser has no View Transitions, the page just changes.
 *
 * `index.css` draws it from the attribute below, so a later look for page changes (ticket 249's
 * rise) restyles the same View Transition rather than starting another.
 */
export type Step = "forward" | "back";

/** On the page's root while a page change runs, saying which way it goes. */
const MOVING = "data-page-move";

/** The name of the shared element that carries an Idea's name from one page to the next. */
const IDEA_NAME = "idea-title";

/** Where an Idea shows by name on a page a Move can leave from: its chip or its sheet's title. */
const ideaShown = (ideaId: string) => {
  const id = CSS.escape(ideaId);
  return `[data-idea="${id}"], [data-idea-title="${id}"]`;
};

/** The title of a page that an Idea's Session opens on (`TopBar`'s `idea`). */
const ideaLanding = (ideaId: string) => `[data-lands-idea="${CSS.escape(ideaId)}"]`;

/** The page change running now, so one that ends after a newer one began leaves it be. */
let running: ViewTransition | undefined;

/**
 * Changes the page with `apply`, which must change the DOM when it runs, as one View Transition
 * moving `step`'s way. With `idea`, that Idea's name, as the old page shows it, becomes the new
 * page's title: the board's chip or the sheet's title flies to the Session's TopBar. Under
 * reduced motion nothing crosses the screen, so the name only fades with its page (rule 8).
 */
export function changePage(apply: () => void, step: Step, idea?: string): void {
  if (!document.startViewTransition || document.visibilityState === "hidden") {
    apply();
    return;
  }
  const root = document.documentElement;
  root.setAttribute(MOVING, step);
  const from = idea && !reducedMotion() ? lastShown(ideaShown(idea)) : null;
  if (from) from.style.viewTransitionName = IDEA_NAME;
  let to: HTMLElement | null = null;
  const change = document.startViewTransition(() => {
    // The old page is captured by now; the chip may still be on the new one, as in the panel
    // beside a terminal, and a name is shared by one element only.
    if (from) from.style.viewTransitionName = "";
    flushSync(apply);
    if (from && idea) {
      to = document.querySelector<HTMLElement>(ideaLanding(idea));
      if (to) to.style.viewTransitionName = IDEA_NAME;
    }
  });
  running = change;
  void change.finished
    .catch(() => {})
    .finally(() => {
      if (to) to.style.viewTransitionName = "";
      if (running !== change) return;
      running = undefined;
      root.removeAttribute(MOVING);
    });
}

/**
 * Calls `then` once the page has crossed over: when the page change running now has run, or at
 * the next frame where none runs. What opens over a page that has just arrived, as an Idea's
 * sheet reached by Up (ticket 422), draws then rather than in the crossover's frames, which it
 * held for 100 to 380 ms on a phone. Returns what calls it off.
 */
export function afterPageChange(then: () => void): () => void {
  let off = false;
  const call = () => {
    if (!off) then();
  };
  if (running)
    void running.finished.catch(() => {}).finally(() => requestAnimationFrame(call));
  else requestAnimationFrame(call);
  return () => {
    off = true;
  };
}

/** The last element on the page matching `selector` that is drawn: a sheet's over the board's. */
function lastShown(selector: string): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(selector)];
  return all.reverse().find((each) => each.getClientRects().length > 0) ?? null;
}

/** On the page's root while a cross-fade in place runs. */
const FADING = "data-page-fade";

/**
 * Changes what the page shows in place with `apply`, as one View Transition in which the old
 * picture fades out at `close` while the new one fades in at `open`: a theme switch, which
 * cross-fades rather than cutting (issue 398, design language 1.6 rules 6 and 8). Nothing moves,
 * so under reduced motion it is the same fade, both at `close`. Without View Transitions the page
 * just changes.
 */
export function crossFadePage(apply: () => void): void {
  if (!document.startViewTransition || document.visibilityState === "hidden") {
    apply();
    return;
  }
  const root = document.documentElement;
  root.setAttribute(FADING, "");
  const fade = document.startViewTransition(() => flushSync(apply));
  void fade.finished.catch(() => {}).finally(() => root.removeAttribute(FADING));
}
