import type { BrowserContext, Page } from "@playwright/test";

/**
 * Measures motion against the Owner's rule, every transition and movement has to be smooth, without exception
 * (design language §1.6, ticket 187). Chromium reports layout shifts and long animation frames;
 * Safari doesn't, so these run in Chromium only.
 */

/** The properties an animation may change (§1.6, rule 1). */
const ALLOWED = new Set([
  "opacity",
  "transform",
  "translate",
  "scale",
  "rotate",
  "color",
  "background-color",
  "border-color",
  // A transition of border-color runs, and is reported, side by side.
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "fill",
  "stroke",
]);

export interface Motion {
  /** What started it: a CSS transition, a CSS animation, or a script's `animate`. */
  kind: "transition" | "animation" | "script";
  /** The element's aria-label or `data-slot`, for a readable failure. */
  on: string;
  properties: string[];
  durationMs: number;
  /** For a script's animation, the transform its first frame starts from. */
  from?: string;
}

/**
 * Records every animation the page runs from now on: transitions by the property they change,
 * CSS and scripted animations by their keyframes' properties. A blur of 0 that tw-animate writes
 * into every keyframe moves nothing, so it isn't counted.
 */
export async function recordMotion(context: BrowserContext) {
  await context.addInitScript(`
    window.__moved = [];
    const name = (el) =>
      (el && el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("data-slot"))) || el?.tagName || "";
    const unchangedFilter = (key, frames) =>
      key === "filter" && frames.every((frame) => !frame.filter || /^(none|blur\\(0(px)?\\))$/.test(String(frame.filter)));
    const propertiesOf = (frames) =>
      [...new Set(frames.flatMap((frame) => Object.keys(frame)))]
        .filter((key) => !["offset", "easing", "composite", "computedOffset"].includes(key))
        .filter((key) => !unchangedFilter(key, frames))
        .map((key) => key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()));
    const durationOf = (animation) => {
      const duration = animation.effect.getComputedTiming().duration;
      return typeof duration === "number" ? duration : 0;
    };
    addEventListener("transitionrun", (event) => {
      window.__moved.push({ kind: "transition", on: name(event.target), properties: [event.propertyName],
        durationMs: parseFloat(getComputedStyle(event.target).transitionDuration) * 1000 });
    }, true);
    addEventListener("animationstart", (event) => {
      for (const animation of event.target.getAnimations()) {
        if (animation.animationName !== event.animationName) continue;
        window.__moved.push({ kind: "animation", on: name(event.target),
          properties: propertiesOf(animation.effect.getKeyframes()),
          durationMs: durationOf(animation) });
      }
    }, true);
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options);
      const keyframes = animation.effect.getKeyframes();
      window.__moved.push({ kind: "script", on: name(this), properties: propertiesOf(keyframes),
        durationMs: durationOf(animation), from: keyframes[0]?.transform ?? "" });
      return animation;
    };
  `);
}

/** Every animation recorded since the page loaded. */
export function recorded(page: Page): Promise<Motion[]> {
  return page.evaluate("window.__moved");
}

/** Each recorded animation that changed a property outside rule 1, for a readable failure. */
export function outsideTheRule(all: Motion[]): string[] {
  return all.flatMap((each) =>
    each.properties
      .filter((property) => !ALLOWED.has(property))
      .map((property) => `${each.kind} of ${property} on ${each.on}`),
  );
}

/**
 * The layout shift `act` causes, summed over every shift and not only those CLS counts: the
 * Owner's rule covers shifts right after a tap too. Under 0.001 means nothing moved.
 */
export async function shiftDuring(
  page: Page,
  act: () => Promise<void>,
  settleMs = 600,
): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __shift: number };
    w.__shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        w.__shift += (entry as unknown as { value: number }).value;
    }).observe({ type: "layout-shift" });
  });
  await act();
  await page.waitForTimeout(settleMs);
  return page.evaluate(() => (window as unknown as { __shift: number }).__shift);
}

/**
 * The longest main-thread block, in ms, of the animation frames during `act`. Headless frame
 * pacing follows the machine's load, so a spec reports this and fails only past 100 ms.
 */
export async function longestBlockDuring(
  page: Page,
  act: () => Promise<void>,
): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __blocked: number };
    w.__blocked = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const blocking = (entry as unknown as { blockingDuration: number })
          .blockingDuration;
        w.__blocked = Math.max(w.__blocked, blocking);
      }
    }).observe({ type: "long-animation-frame" });
  });
  await act();
  await page.waitForTimeout(400);
  return page.evaluate(() => (window as unknown as { __blocked: number }).__blocked);
}
