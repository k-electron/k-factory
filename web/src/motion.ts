import type { MotionToken } from "./designLanguage.ts";

/**
 * A CSS time in milliseconds. The build writes the motion tokens in seconds (`200ms` becomes
 * `.2s`), so the unit has to be read, not assumed (tickets 188 and 224).
 */
export function cssTimeInMs(time: string): number {
  const value = Number.parseFloat(time);
  if (Number.isNaN(value)) return 0;
  return time.trim().endsWith("ms") ? value : value * 1000;
}

/**
 * A motion token's duration in milliseconds and its easing, as the page has them now
 * (index.css, design language 1.6): shorter under reduced motion. `hover` has no curve of its
 * own and takes Tailwind's, as CSS does at that token.
 */
export function motionToken(name: MotionToken): { duration: number; easing: string } {
  const style = getComputedStyle(document.documentElement);
  return {
    duration: cssTimeInMs(style.getPropertyValue(`--motion-${name}-duration`)),
    easing:
      style.getPropertyValue(`--motion-${name}-easing`).trim() ||
      style.getPropertyValue("--default-transition-timing-function").trim(),
  };
}

/** How far below where it is laid out `element` is drawn now, part way through a glide or rise. */
export function drawnBelow(element: Element | null): number {
  const transform = element ? getComputedStyle(element).transform : "none";
  return !transform || transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
}

/** The Owner's device asks for reduced motion: what moves fades in place (rule 8). */
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Cross-fades `content` to where `land` scrolls it, unseen (tickets 235 and 266, design language 1.6):
 * out at `close`, the scroll set, and back in at `open`. Only opacity changes, never layout.
 * Returns the fade running, or undefined once landed with nothing left to run.
 */
export function crossFade(content: Element, land: () => void): Animation | undefined {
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

/**
 * A CSS easing as a function of time from 0 to 1, for motion a script steps through itself, such
 * as a scroll (ticket 227): a cubic Bézier curve as CSS draws it, anything else a straight line.
 */
export function easingCurve(easing: string): (t: number) => number {
  const match = /cubic-bezier\(([^)]+)\)/.exec(easing);
  const points = match?.[1]?.split(",").map((n) => Number.parseFloat(n));
  if (points?.length !== 4 || points.some(Number.isNaN)) return (t) => t;
  const [x1, y1, x2, y2] = points as [number, number, number, number];
  // Each coordinate of the curve at parameter s, with its ends at (0, 0) and (1, 1).
  const at = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  const slope = (a: number, b: number, s: number) =>
    3 * a * (1 - s) ** 2 + 6 * (b - a) * s * (1 - s) + 3 * (1 - b) * s ** 2;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // The parameter whose x is t: Newton's steps, then halving where the slope is too flat.
    let s = t;
    for (let step = 0; step < 8; step++) {
      const off = at(x1, x2, s) - t;
      const d = slope(x1, x2, s);
      if (Math.abs(off) < 1e-7) return at(y1, y2, s);
      if (Math.abs(d) < 1e-6) break;
      s -= off / d;
    }
    let low = 0;
    let high = 1;
    s = t;
    while (high - low > 1e-7) {
      if (at(x1, x2, s) < t) low = s;
      else high = s;
      s = (low + high) / 2;
    }
    return at(y1, y2, s);
  };
}

/**
 * Runs `change`, which moves `elements` in the page's layout, and slides each from where it was
 * drawn to where it lands, by transform at `close`, so nothing jumps and the browser counts no
 * layout shift (design language 1.6 rules 3 and 4): a field giving back the height a message grew
 * it by, and what rides on it (ticket 428). Under reduced motion each fades in where it lands.
 */
export function glideThrough(elements: Element[], change: () => void): void {
  const before = elements.map((element) => element.getBoundingClientRect().top);
  change();
  const { duration, easing } = motionToken("close");
  if (duration <= 0) return;
  const reduce = reducedMotion();
  elements.forEach((element, at) => {
    const by = (before[at] ?? 0) - element.getBoundingClientRect().top;
    if (Math.abs(by) < 0.5) return;
    element.animate(
      reduce
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: `translateY(${by}px)` }, { transform: "none" }],
      { duration, easing },
    );
  });
}

/**
 * Lands on a row of the page by its id (ticket 852, design language 3.1): unless the row already
 * shows whole below its `scroll-margin-top` (12 px under the TopBar and any notice), its scroller
 * glides, at once under reduced motion, to put the row's top at that margin; then the row's
 * `land` highlight plays once and its first control takes the focus. The scroller is moved
 * itself: on an iPhone `scrollIntoView` can move the page's own viewport too. The row must be
 * positioned, as a row or card already is.
 */
export function landOn(id: string): void {
  const row = document.getElementById(id);
  if (!row) return;
  // Taken off and put back, so a second landing plays it again; it holds the scroll margin.
  row.classList.remove("land");
  void row.offsetWidth;
  row.classList.add("land");
  let scroller = row.parentElement;
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY))
    scroller = scroller.parentElement;
  if (scroller) {
    const margin = Number.parseFloat(getComputedStyle(row).scrollMarginTop) || 0;
    const box = row.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    if (box.top < view.top + margin || box.bottom > view.bottom)
      scroller.scrollTo({
        top: scroller.scrollTop + box.top - view.top - margin,
        behavior: reducedMotion() ? "auto" : "smooth",
      });
  }
  row.querySelector<HTMLElement>("button, a[href]")?.focus({ preventScroll: true });
}
