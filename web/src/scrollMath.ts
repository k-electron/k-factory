/**
 * The arithmetic behind touch and wheel scrolling of a Session's scrollback, kept free of the
 * DOM so it can be tested on its own (see `touchScroll.ts` and `wheelReports.ts`).
 */

/** One frame at 60 Hz, in ms. */
export const FRAME_MS = 1000 / 60;
/**
 * The share of speed a fast glide keeps each millisecond: a little gentler than iOS's
 * normal (0.998), to make up for the distance the settle takes off.
 */
const DECELERATION_PER_MS = 0.9985;
/**
 * Below this many lines per frame a glide settles to a stop at an even rate, over
 * `SETTLE_MS` from this speed, rather than fading as iOS does. Scrollback moves in whole
 * lines, so a slow glide can only step a line every few frames, and iOS's long fade would
 * spend over a second visibly stepping down through those speeds.
 */
const SETTLE_LINES_PER_FRAME = 2;
const SETTLE_MS = 400;

/**
 * A glide's speed (px/ms, signed) `elapsedMs` after it was `speed`: fading as iOS lists do
 * while fast, then settling evenly to 0. It never changes direction.
 */
export function glideSpeedAfter(
  speed: number,
  elapsedMs: number,
  lineHeight: number,
): number {
  const settleSpeed = (SETTLE_LINES_PER_FRAME * lineHeight) / FRAME_MS;
  const size = Math.abs(speed);
  const slower =
    size > settleSpeed
      ? size * DECELERATION_PER_MS ** elapsedMs
      : size - (settleSpeed / SETTLE_MS) * elapsedMs;
  return slower <= 0 ? 0 : Math.sign(speed) * slower;
}

/** `WheelEvent.DOM_DELTA_PIXEL`. */
const DELTA_PIXEL = 0;
/** Below this many pixels a wheel event is likely a trackpad's, as xterm.js judges it. */
const TRACKPAD_DELTA_PX = 50;
const TRACKPAD_DAMPING = 0.3;

/**
 * Whether xterm.js would have scrolled for this wheel event, and which way (-1 up into
 * scrollback, 1 down, 0 not yet): the same sum it does, carrying part-lines between events so a
 * trackpad's small deltas add up. Returns the step and the carry for the next event.
 */
export function wheelStep(
  event: { deltaY: number; deltaMode: number },
  lineHeight: number,
  carry: number,
  sensitivity: number,
): { step: number; carry: number } {
  let amount = event.deltaY * sensitivity;
  if (event.deltaMode !== DELTA_PIXEL) return { step: Math.sign(amount), carry };
  amount /= lineHeight;
  if (Math.abs(event.deltaY) < TRACKPAD_DELTA_PX) amount *= TRACKPAD_DAMPING;
  const total = carry + amount;
  const whole = Math.trunc(total);
  return { step: Math.sign(whole), carry: total - whole };
}
