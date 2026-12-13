import type { BrowserContext, Page } from "@playwright/test";

/**
 * Measures motion against the Owner's rule, "transitions and movements must always be smooth"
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
    // A transition's own duration: the one listed at its property, or at the shorthand it is a
    // longhand of, or at "all".
    const transitionMs = (el, property) => {
      const style = getComputedStyle(el);
      const properties = style.transitionProperty.split(", ");
      const durations = style.transitionDuration.split(", ");
      const shorthand = property.replace(/^border-(top|right|bottom|left)-color$/, "border-color");
      const at = [property, shorthand, "all"].map((each) => properties.indexOf(each)).find((i) => i >= 0) ?? 0;
      return parseFloat(durations[at % durations.length]) * 1000;
    };
    addEventListener("transitionrun", (event) => {
      window.__moved.push({ kind: "transition", on: name(event.target), properties: [event.propertyName],
        durationMs: transitionMs(event.target, event.propertyName) });
    }, true);
    // When each animation starts, so a long-frame check counts from the motion it is about.
    window.__starts = [];
    addEventListener("animationstart", (event) => {
      for (const animation of event.target.getAnimations()) {
        if (animation.animationName !== event.animationName) continue;
        window.__starts.push({ on: event.target, at: performance.now(),
          loop: animation.effect.getComputedTiming().iterations === Infinity });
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

/**
 * A longhand of an allowed shorthand counts as the shorthand: a transition of `border-color`
 * runs, and is reported, as its four sides.
 */
const allowed = (property: string) =>
  ALLOWED.has(property) ||
  ALLOWED.has(property.replace(/^border-(top|right|bottom|left)-color$/, "border-color"));

/** Each recorded animation that changed a property outside rule 1, for a readable failure. */
export function outsideTheRule(all: Motion[]): string[] {
  return all.flatMap((each) =>
    each.properties
      .filter((property) => !allowed(property))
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

/** How long a loaded runner holds a page's first draw up, in ms (issues 321 and 337). */
const HELD_UP_MS = 150;

/**
 * Holds the page's main thread for 150 ms in the frame that first draws `selector`, before
 * anything in it moves: what a loaded runner does to a page's first draw (issues 321 and 337).
 * A long-frame check about motion must not count it.
 */
export async function holdUpFirstDraw(context: BrowserContext, selector: string) {
  await context.addInitScript(`
    new MutationObserver((_, watching) => {
      if (!document.querySelector(${JSON.stringify(selector)})) return;
      watching.disconnect();
      const end = performance.now() + ${HELD_UP_MS};
      while (performance.now() < end);
    }).observe(document, { childList: true, subtree: true });
  `);
}

/**
 * The longest main-thread block, in ms, of the animation frames during `act`. Headless frame
 * pacing follows the machine's load, so a spec reports this and fails only past 100 ms.
 */
export async function longestBlockDuring(
  page: Page,
  act: () => Promise<void>,
): Promise<number> {
  await watchBlocks(page);
  await act();
  await page.waitForTimeout(400);
  return readBlocks(page);
}

/**
 * The longest main-thread block, in ms, of the animation frames while a page change crosses over:
 * from its View Transition's first frame until it has run (design language 1.6 rules 5 and 10).
 * The new page's own first draw, in the frame before the crossover moves, is not counted, as a
 * page's first draw isn't; nor is what it draws once it has landed, before anything moves again:
 * an entrance it starts then is measured from its first frame with `longestBlockFromEntrance`
 * (ticket 422).
 */
export async function longestBlockWhileCrossing(
  page: Page,
  act: () => Promise<void>,
): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __crossedAt?: number; __movesFrom?: number };
    const root = document.documentElement;
    w.__crossedAt = undefined;
    w.__movesFrom = undefined;
    // The crossover moves from the frame after the new page is drawn: its transition's `ready`.
    const cross = document.startViewTransition.bind(document);
    document.startViewTransition = ((update: () => void) => {
      document.startViewTransition = cross;
      const change = cross(update);
      void change.ready.then(
        () => (w.__movesFrom = performance.now()),
        () => {},
      );
      return change;
    }) as typeof document.startViewTransition;
    let crossing = false;
    new MutationObserver((_, watching) => {
      if (root.hasAttribute("data-page-move")) crossing = true;
      else if (crossing) {
        w.__crossedAt = performance.now();
        watching.disconnect();
      }
    }).observe(root, { attributes: true, attributeFilter: ["data-page-move"] });
  });
  await watchBlocks(page);
  await act();
  const crossed = await page.waitForFunction(
    () => (window as unknown as { __crossedAt?: number }).__crossedAt,
  );
  const until = (await crossed.jsonValue()) as number;
  const from = await page.evaluate(
    () => (window as unknown as { __movesFrom?: number }).__movesFrom,
  );
  // A frame is reported once it has ended.
  await page.waitForTimeout(400);
  return readBlocks(page, until, from);
}

/** How long an entrance takes at most: in place within 700 ms (design language 1.6). */
const ENTRANCE_MS = 700;

/**
 * The longest main-thread block, in ms, of the animation frames while something enters (design
 * language 1.6 rule 10, "while something moves"): from the first entrance on an element inside
 * `within` for the 700 ms an entrance takes at most, and during `act`. A frame that ended before
 * the entrance started, such as the page's start or first draw, is the page's own cost and is not
 * counted, however late the test looks (issues 321 and 337). Needs `recordMotion`.
 */
export async function longestBlockFromEntrance(
  page: Page,
  within: string,
  act: () => Promise<void> = async () => {},
): Promise<number> {
  const entered = await page.waitForFunction(
    (within) =>
      (window as unknown as { __starts: Start[] }).__starts.find(
        (start) => !start.loop && start.on.closest(within),
      )?.at,
    within,
  );
  const from = (await entered.jsonValue()) as number;
  await watchBlocks(page, from);
  await act();
  await page.waitForFunction((end) => performance.now() >= end, from + ENTRANCE_MS);
  await page.waitForTimeout(400);
  return readBlocks(page);
}

/** An animation's start, as `recordMotion` notes it: on what, whether it loops, and when. */
interface Start {
  on: Element;
  loop: boolean;
  at: number;
}

/**
 * Starts keeping the blocks of the frames from now on, or, given `since`, of every frame that
 * ended after it, including those already reported.
 */
async function watchBlocks(page: Page, since?: number) {
  await page.evaluate((since) => {
    const w = window as unknown as {
      __blockedFrames: { start: number; blocking: number }[];
      __blocks?: PerformanceObserver;
    };
    w.__blocks?.disconnect();
    w.__blockedFrames = [];
    w.__blocks = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (since !== undefined && entry.startTime + entry.duration <= since) continue;
        const blocking = (entry as unknown as { blockingDuration: number })
          .blockingDuration;
        w.__blockedFrames.push({ start: entry.startTime, blocking });
      }
    });
    w.__blocks.observe({ type: "long-animation-frame", buffered: since !== undefined });
  }, since);
}

/**
 * The longest block kept since `watchBlocks`, which then stops keeping; given `until`, of the
 * frames that started before it, and given `from`, of those that started at it or after.
 */
function readBlocks(page: Page, until?: number, from?: number): Promise<number> {
  return page.evaluate(
    ({ until, from }) => {
      const w = window as unknown as {
        __blockedFrames: { start: number; blocking: number }[];
        __blocks?: PerformanceObserver;
      };
      w.__blocks?.disconnect();
      return Math.max(
        0,
        ...w.__blockedFrames
          .filter((frame) => until === undefined || frame.start < until)
          .filter((frame) => from === undefined || frame.start >= from)
          .map((frame) => frame.blocking),
      );
    },
    { until, from },
  );
}

/** A loop that runs now: an animation that repeats for ever (ticket 239). */
export interface Loop {
  /** The element's aria-label or `data-slot`, and its pseudo-element if the loop is on one. */
  on: string;
  /** The CSS animation's name, or a scripted one's id. */
  name: string;
}

/**
 * Every animation on the page that repeats for ever and is playing now, paused ones left out
 * (design language 1.6, rule 13). A loop that runs while the page is hidden, off-screen or
 * under reduced motion shows up here.
 */
export function runningLoops(page: Page): Promise<Loop[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === "running" &&
          animation.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY,
      )
      .map((animation) => {
        const effect = animation.effect as KeyframeEffect;
        const el = effect.target;
        const label =
          el?.getAttribute("aria-label") ||
          el?.getAttribute("data-slot") ||
          el?.tagName ||
          "";
        return {
          on: `${label}${effect.pseudoElement ?? ""}`,
          name: (animation as CSSAnimation).animationName ?? animation.id,
        };
      }),
  );
}

/**
 * Tells the page it is hidden, or shown again, as a phone does when the Owner switches to
 * another app: `document.visibilityState` reads so, and `visibilitychange` fires.
 */
export async function setPageHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hidden) => {
    const state = hidden ? "hidden" : "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => state,
    });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

/**
 * The layout shift since the page loaded, summed over every shift: for a first draw, where
 * nothing was on the page to watch before it.
 */
export function shiftSinceLoad(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((done) => {
        new PerformanceObserver((list, observer) => {
          observer.disconnect();
          done(
            list
              .getEntries()
              .reduce(
                (sum, entry) => sum + (entry as unknown as { value: number }).value,
                0,
              ),
          );
        }).observe({ type: "layout-shift", buffered: true });
        // With no shift at all the observer never reports.
        setTimeout(() => done(0), 200);
      }),
  );
}
