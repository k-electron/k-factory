/**
 * The arithmetic behind the Reading view following Claude Code at the end of the conversation
 * (ticket 234, ADR 0045), kept free of the DOM so it can be tested on its own. `useReadersPlace`
 * moves the page; this decides from numbers. Go to latest reads `readOut` (ticket 235).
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
 * move, and never more than a screen, so a long arrival never slides in from far below.
 */
export function glideFrom(drawnAt: number, moved: number, viewport: number): number {
  return Math.min(viewport, Math.max(0, drawnAt + moved));
}

/**
 * The opacity a cross-fade starts from under reduced motion, once the conversation has `moved`
 * up: lower the more of the screen changed, never above half-seen, so a move is always seen to
 * happen, and never above where a fade still running (`drawnAt`) has got to.
 */
export function fadeFrom(drawnAt: number, moved: number, viewport: number): number {
  const changed = viewport > 0 ? Math.min(1, moved / viewport) : 1;
  return Math.min(drawnAt, 0.5, 1 - changed);
}
