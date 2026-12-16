// @vitest-environment jsdom
/// <reference lib="dom" />
import { act, createElement, type RefObject, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stagger, useFirstDraw, usePauseWhenUnseen } from "../web/src/decoration.ts";

/**
 * Ticket 239 (design language 1.6, rules 11 and 13): an entrance runs on a page's or sheet's
 * first draw and never on a re-render with new state, a staggered list is in place within
 * 700 ms, and a loop pauses while the page is hidden or it is off-screen.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** What each draw of the sample page saw, and how to give it new state as the Host would. */
const page = { seen: [] as boolean[], refresh: () => {} };

/** What each draw of a page with a rising section saw (issue 713). */
const rising = { seen: [] as boolean[] };

/** A page whose section rises in on its first draw. */
function Rising() {
  const first = useFirstDraw();
  rising.seen.push(first);
  // Its stylesheet's rise, which jsdom doesn't load, written on the element.
  return createElement(
    "section",
    first ? { className: "decor-rise", style: { animationName: "decor-rise" } } : {},
  );
}

/** A page that draws again whenever its state changes. */
function Page() {
  const [, setReading] = useState(0);
  page.refresh = () => setReading((n) => n + 1);
  page.seen.push(useFirstDraw());
  return null;
}

describe("an entrance", () => {
  function drawPage() {
    page.seen = [];
    act(() => root.render(createElement(Page)));
    return { seen: page.seen, refresh: () => act(() => page.refresh()) };
  }

  it("runs on the page's first draw", () => {
    const { seen } = drawPage();
    expect(seen.at(-1)).toBe(true);
  });

  it("doesn't run again when new state redraws the page", () => {
    const { seen, refresh } = drawPage();
    act(() => vi.advanceTimersByTime(1000));
    expect(seen.at(-1)).toBe(false);
    const before = seen.length;
    refresh();
    refresh();
    expect(seen.length).toBeGreaterThan(before);
    expect(seen.slice(before)).toEqual(seen.slice(before).map(() => false));
  });

  it("ends only once an entrance that started late has run out (issue 683)", async () => {
    // A busy phone can start an entrance well after the first frame: its time hasn't run out
    // when the page's has, and taking its class away then cuts it short, a jump.
    let ran = () => {};
    const late = {
      animationName: "decor-rise",
      playState: "running",
      effect: { getComputedTiming: () => ({ endTime: 500 }) },
      finished: new Promise<void>((done) => {
        ran = done;
      }),
    };
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => setTimeout(run, 0));
    Object.defineProperty(document, "getAnimations", {
      configurable: true,
      value: () => [late],
    });
    try {
      const { seen } = drawPage();
      act(() => vi.advanceTimersByTime(2000));
      expect(seen.at(-1)).toBe(true);
      await act(async () => {
        ran();
        await late.finished;
      });
      expect(seen.at(-1)).toBe(false);
    } finally {
      Reflect.deleteProperty(document, "getAnimations");
    }
  });

  it("ends only once a rising section has run, though the browser lists no entrance (issue 713)", () => {
    // WebKit under load can list a sheet's rises late, or not yet, when the page's time is up:
    // the section itself still waits for its rise, and taking its class away then is a jump.
    const draws = rising.seen;
    draws.length = 0;
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => setTimeout(run, 0));
    act(() => root.render(createElement(Rising)));
    act(() => vi.advanceTimersByTime(1000));
    expect(draws.at(-1)).toBe(true);
    const section = host.querySelector("section");
    if (!section) throw new Error("no section drawn");
    act(() => {
      section.dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(draws.at(-1)).toBe(false);
  });

  it("runs again when the page is drawn anew", () => {
    drawPage();
    act(() => vi.advanceTimersByTime(1000));
    act(() => root.render(null));
    const { seen } = drawPage();
    expect(seen.at(-1)).toBe(true);
  });
});

describe("a stagger", () => {
  const delay = (index: number) =>
    (stagger(index) as Record<string, string>)["--decor-delay"];

  it("delays each item by its place, 40 ms a step", () => {
    expect([0, 1, 2, 3, 4, 5].map(delay)).toEqual([
      "0ms",
      "40ms",
      "80ms",
      "120ms",
      "160ms",
      "200ms",
    ]);
  });

  it("stops at six steps: the rest arrive with the sixth", () => {
    expect([6, 9, 40].map(delay)).toEqual(["200ms", "200ms", "200ms"]);
  });

  it("in a sheet, waits for the sheet's open before its first step (ticket 243)", () => {
    const after = (index: number) =>
      (stagger(index, { after: "open" }) as Record<string, string>)["--decor-delay"];
    expect([0, 1, 7].map(after)).toEqual([
      "calc(var(--motion-open-duration) + 0ms)",
      "calc(var(--motion-open-duration) + 40ms)",
      "calc(var(--motion-open-duration) + 200ms)",
    ]);
  });
});

/** A sheet whose entrance waits for its open. */
function SheetPage() {
  page.seen.push(useFirstDraw({ after: "open" }));
  return null;
}

describe("an entrance after a sheet's open (ticket 243)", () => {
  const tokens = document.documentElement.style;
  beforeEach(() => {
    tokens.setProperty("--motion-open-duration", "300ms");
    tokens.setProperty("--motion-reveal-duration", "450ms");
  });
  afterEach(() => {
    tokens.removeProperty("--motion-open-duration");
    tokens.removeProperty("--motion-reveal-duration");
  });

  it("keeps running until its last step has risen, after the open, then never again", () => {
    page.seen = [];
    act(() => root.render(createElement(SheetPage)));
    // The last step ends at 300 + 200 + 450 ms; the entrance mustn't be cut before it.
    act(() => vi.advanceTimersByTime(950));
    expect(page.seen.at(-1)).toBe(true);
    act(() => vi.advanceTimersByTime(200));
    expect(page.seen.at(-1)).toBe(false);
  });

  // A busy phone can take a while to paint the sheet's first frame; its entrances start then,
  // so the time they need counts from that frame, or the last one is cut short, a jump.
  it("counts from the sheet's first frame, so a late first frame cuts no step short", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    page.seen = [];
    act(() => root.render(createElement(SheetPage)));
    // The first frame comes 300 ms after the draw.
    act(() => vi.advanceTimersByTime(300));
    act(() => {
      for (const frame of frames.splice(0)) frame(performance.now());
    });
    act(() => vi.advanceTimersByTime(950));
    expect(page.seen.at(-1)).toBe(true);
    act(() => vi.advanceTimersByTime(200));
    expect(page.seen.at(-1)).toBe(false);
  });
});

/** The sample loop's element, once drawn. */
const loop = { ref: { current: null } as RefObject<HTMLSpanElement | null> };

/** A ripple that pauses while unseen. */
function Loop() {
  const ref = useRef<HTMLSpanElement>(null);
  loop.ref = ref;
  usePauseWhenUnseen(ref);
  return createElement("span", { ref, className: "decor-ripple" });
}

describe("a loop", () => {
  let visibility: DocumentVisibilityState = "visible";
  let onScreen: (seen: boolean) => void = () => {};

  beforeEach(() => {
    visibility = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        readonly report: IntersectionObserverCallback;
        constructor(report: IntersectionObserverCallback) {
          this.report = report;
        }
        observe(target: Element) {
          onScreen = (seen) =>
            this.report(
              [{ target, isIntersecting: seen } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            );
        }
        disconnect() {
          onScreen = () => {};
        }
      },
    );
  });

  function drawLoop(): RefObject<HTMLSpanElement | null> {
    act(() => root.render(createElement(Loop)));
    return loop.ref;
  }

  const paused = (ref: RefObject<HTMLElement | null>) =>
    ref.current?.hasAttribute("data-decor-unseen");

  const turn = (state: DocumentVisibilityState) =>
    act(() => {
      visibility = state;
      document.dispatchEvent(new Event("visibilitychange"));
    });

  it("runs while it is seen", () => {
    const ref = drawLoop();
    act(() => onScreen(true));
    expect(paused(ref)).toBe(false);
  });

  it("pauses while the page is hidden, and runs again when it shows", () => {
    const ref = drawLoop();
    act(() => onScreen(true));
    turn("hidden");
    expect(paused(ref)).toBe(true);
    turn("visible");
    expect(paused(ref)).toBe(false);
  });

  it("pauses while it is off-screen, and runs again when it scrolls back", () => {
    const ref = drawLoop();
    act(() => onScreen(false));
    expect(paused(ref)).toBe(true);
    act(() => onScreen(true));
    expect(paused(ref)).toBe(false);
  });

  it("stays paused while hidden even when it comes on screen", () => {
    const ref = drawLoop();
    turn("hidden");
    act(() => onScreen(true));
    expect(paused(ref)).toBe(true);
  });
});
