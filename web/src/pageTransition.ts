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

/**
 * The View Transition running now for each mark on the page's root, so one that ends after a
 * newer one of its kind began leaves the newer one's mark be.
 */
const running = new Map<string, ViewTransition>();

/** Whether a change can run as a View Transition: the browser has them and the page shows. */
function canTransition(): boolean {
  return Boolean(document.startViewTransition) && document.visibilityState !== "hidden";
}

/**
 * Runs `update` as one View Transition while `mark` is on the page's root, set to `value`, for
 * `index.css` to draw it by. When it ends, `ended` runs, and the mark goes unless a newer change
 * with the same mark has begun.
 */
function runTransition(
  mark: string,
  value: string,
  update: () => void,
  ended?: () => void,
): void {
  const root = document.documentElement;
  root.setAttribute(mark, value);
  const change = document.startViewTransition(update);
  running.set(mark, change);
  void change.finished
    .catch(() => {})
    .finally(() => {
      ended?.();
      if (running.get(mark) !== change) return;
      running.delete(mark);
      root.removeAttribute(mark);
    });
}

/** The sheet's title of an Idea, where a Session's page goes back to (ticket 600). */
const ideaSheetTitle = (ideaId: string) => `[data-idea-title="${CSS.escape(ideaId)}"]`;

/**
 * Changes the page with `apply`, which must change the DOM when it runs, as one View Transition
 * moving `step`'s way. With `idea`, that Idea's name is the shared element: as the old page shows
 * it, the board's chip or the sheet's title flies to the Session's TopBar; leaving the Session's
 * page, its TopBar's title flies back to the sheet's title (ticket 600). Under reduced motion
 * nothing crosses the screen, so the name only fades with its page (rule 8).
 */
export function changePage(apply: () => void, step: Step, idea?: string): void {
  if (!canTransition()) {
    apply();
    return;
  }
  const landed = idea && !reducedMotion() ? lastShown(ideaLanding(idea)) : null;
  const from = landed ?? (idea && !reducedMotion() ? lastShown(ideaShown(idea)) : null);
  if (from) from.style.viewTransitionName = IDEA_NAME;
  let to: HTMLElement | null = null;
  const update = () => {
    // The old page is captured by now; the chip may still be on the new one, as in the panel
    // beside a terminal, and a name is shared by one element only.
    if (from) from.style.viewTransitionName = "";
    flushSync(apply);
    if (from && idea) {
      // Leaving a Session's page, the name lands as the sheet's title, or stays put where the
      // new page is a Session's page of the same Idea.
      to =
        (landed && document.querySelector<HTMLElement>(ideaSheetTitle(idea))) ||
        document.querySelector<HTMLElement>(ideaLanding(idea));
      if (to) to.style.viewTransitionName = IDEA_NAME;
    }
  };
  runTransition(MOVING, step, update, () => {
    if (to) to.style.viewTransitionName = "";
  });
}

/**
 * Calls `then` once the page has crossed over: when the page change running now has run, or at
 * the next frame where none runs. What opens over a page that has just arrived, as an Idea's
 * sheet reached by Up (ticket 422), draws then rather than in the crossover's frames, which it
 * held for 100 to 380 ms headless. Returns what calls it off.
 */
export function afterPageChange(then: () => void): () => void {
  let off = false;
  const call = () => {
    if (!off) then();
  };
  const change = running.get(MOVING);
  if (change)
    void change.finished.catch(() => {}).finally(() => requestAnimationFrame(call));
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
  if (!canTransition()) {
    apply();
    return;
  }
  runTransition(FADING, "", () => flushSync(apply));
}

/** On the page's root while a view change inside a sheet runs, saying which way it goes. */
const SHEET_MOVING = "data-sheet-move";

/** The names a view change inside a sheet shares: its scrolling body, title and Close. */
const SHEET_PANE = "sheet-pane";
const SHEET_TITLE = "sheet-title";
const SHEET_CLOSE = "sheet-close";

/**
 * Which view change inside a sheet named each element last. One that ends after a newer one
 * has begun, as WebKit's can, takes off only the names it still holds, so the newer change's
 * new side keeps its pane and Close (issue 640).
 */
const namedBy = new WeakMap<HTMLElement, object>();

/**
 * Changes what the open sheet shows with `apply`, as a view change inside it (ticket 468, design
 * language 1.6 rule 5, ADR 0033): a Child Idea's sheet in its parent's place, or Recover in the
 * Idea's details'. The sheet stays put, its Close too, and the page behind it is never captured;
 * the outgoing content slides out `step`'s way at `close` and the incoming slides in at `open`,
 * at its top, while the header's title, where it shows, is carried rather than slid. Under
 * reduced motion the content and its title only fade (rule 8). Where no sheet is open or the
 * browser has no View Transitions, it just changes.
 */
export function changeSheet(apply: () => void, step: Step): void {
  const body = lastShown('[data-slot="sheet-scroll"]');
  if (!canTransition() || !body) {
    apply();
    return;
  }
  const close = body.parentElement?.querySelector<HTMLElement>(":scope > button") ?? null;
  const named = new Set<HTMLElement>();
  const mine = {};
  const name = (element: HTMLElement | null, as: string) => {
    if (!element) return;
    element.style.viewTransitionName = as;
    named.add(element);
    namedBy.set(element, mine);
  };
  name(body, SHEET_PANE);
  name(close, SHEET_CLOSE);
  // Under reduced motion nothing crosses the screen, so the title fades with the content.
  const titled = reducedMotion() ? null : titleShown(body);
  name(titled, SHEET_TITLE);
  const update = () => {
    // The old content is captured by now; its title leaves with it.
    if (titled) titled.style.viewTransitionName = "";
    flushSync(apply);
    body.scrollTop = 0;
    // The title is shared only where it showed on both sides.
    if (titled) name(titleShown(body), SHEET_TITLE);
  };
  runTransition(SHEET_MOVING, step, update, () => {
    for (const element of named)
      if (namedBy.get(element) === mine) element.style.viewTransitionName = "";
  });
}

/** The sheet's title, where the whole of it shows in the sheet's scrolling `body`. */
function titleShown(body: HTMLElement): HTMLElement | null {
  const title = body.querySelector<HTMLElement>('[data-slot="sheet-title"]');
  if (!title) return null;
  const inside = body.getBoundingClientRect();
  const at = title.getBoundingClientRect();
  return at.top >= inside.top && at.bottom <= inside.bottom ? title : null;
}
