/**
 * The arithmetic behind the Reading view following Claude Code at the end of the conversation
 * (ticket 234, ADR 0045), kept free of the DOM so it can be tested on its own. `useReadersPlace`
 * moves the page; this decides from numbers, Go to latest's showing and its way there among them
 * (ticket 235).
 */

/**
 * How near the end, in pixels, still counts as at the end: about a line, so a reader who stops
 * a little short, or whom an iPhone bounces back a few pixels, is still followed.
 */
export const AT_END_SLACK = 24;

/** Where a view is scrolled to: its top, its content's height and its own height, in px. */
export interface Scroll {
  top: number;
  height: number;
  viewport: number;
}

/** How many pixels of the conversation lie below what is in view; never less than 0. */
function belowView({ top, height, viewport }: Scroll): number {
  return Math.max(0, height - viewport - top);
}

/** Whether the Owner is at the end, within about a line: there the view follows. */
export function atEnd(scroll: Scroll): boolean {
  return belowView(scroll) <= AT_END_SLACK;
}

/** How many screens of the conversation lie below what is in view. */
export function screensAway(scroll: Scroll): number {
  return scroll.viewport > 0 ? belowView(scroll) / scroll.viewport : 0;
}

/** What the Reading view needs to know of where the Owner is. */
export interface ReadOut {
  /** The view follows Claude Code. */
  atEnd: boolean;
  /** How many screens away the end is. */
  screensAway: number;
}

/** Whether the view follows, and how far the end is. */
export function readOut(scroll: Scroll): ReadOut {
  return { atEnd: atEnd(scroll), screensAway: screensAway(scroll) };
}

/**
 * How far below where it lands, in px, the conversation starts a glide once it has `moved` up:
 * from where it is drawn now (`drawnAt`, part way through a glide still running) plus the new
 * move, and never more than `screens` screens: one as the view follows, so a long arrival never
 * slides in from far below; two for Go to latest, so it starts from where the Owner was. A move
 * down (`moved` below 0), as where the end comes up to meet a closing fold (ticket 236), starts
 * the glide above, as far.
 */
export function glideFrom(
  drawnAt: number,
  moved: number,
  viewport: number,
  screens = 1,
): number {
  const most = viewport * screens;
  return Math.min(most, Math.max(-most, drawnAt + moved));
}

/** Past how many screens from the end Go to latest shows with nothing new below (ticket 235). */
export const GO_TO_LATEST_SCREENS = 0.5;

/** Within how many screens of the end Go to latest glides there; past them it cross-fades. */
export const GLIDE_SCREENS = 2;

/**
 * Whether Go to latest shows: once the end is more than half a screen away, or nearer once
 * something new is below, and never at the end, where the view follows.
 */
export function goToLatestShows(scroll: Scroll, newBelow: boolean): boolean {
  if (atEnd(scroll)) return false;
  return newBelow || screensAway(scroll) > GO_TO_LATEST_SCREENS;
}

/**
 * How Go to latest gets there: a glide when the latest turn is within two screens, a
 * cross-fade past that, so it never whips through pages, and a cross-fade under reduced motion
 * (design language 1.6, rules 4 and 8).
 */
export function goToLatestBy(scroll: Scroll, reduce: boolean): "glide" | "cross-fade" {
  return !reduce && screensAway(scroll) <= GLIDE_SCREENS ? "glide" : "cross-fade";
}

/**
 * The opacity a cross-fade starts from under reduced motion, once the conversation has `moved`
 * up or down: lower the more of the screen changed, never above half-seen, so a move is always seen to
 * happen, and never above where a fade still running (`drawnAt`) has got to.
 */
export function fadeFrom(drawnAt: number, moved: number, viewport: number): number {
  const changed = viewport > 0 ? Math.min(1, Math.abs(moved) / viewport) : 1;
  return Math.min(drawnAt, 0.5, 1 - changed);
}
