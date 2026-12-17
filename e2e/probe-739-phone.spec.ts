/**
 * PROBE for issue 739, removed before merge: what holds WebKit's main thread under Playwright
 * 1.66 when the Design page draws its parts after opening without an address. It fails on purpose
 * on WebKit, carrying what it saw in its message, since CI shows a failure's text.
 */
import { resolve } from "node:path";
import { type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context, browserName }) => {
  // Chromium's counts, taken on the build box with 1.65: no gap over 200 ms, parts drawn at
  // about 310 ms, 607 getComputedStyle, 118 getBoundingClientRect, 5 rAF, 17 port messages.
  test.skip(browserName !== "webkit", "a probe of WebKit only");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

/** Counts the calls that can hold the main thread, and a heartbeat that shows how long it was held. */
function watch() {
  const w = window as unknown as Record<string, unknown>;
  const counts: Record<string, number> = {};
  const count = (name: string) => {
    counts[name] = (counts[name] ?? 0) + 1;
  };
  const wrap = (owner: object, key: string, name: string) => {
    const was = (owner as Record<string, unknown>)[key];
    if (typeof was !== "function") return;
    (owner as Record<string, unknown>)[key] = function (
      this: unknown,
      ...args: unknown[]
    ) {
      count(name);
      return (was as (...a: unknown[]) => unknown).apply(this, args);
    };
  };
  wrap(window, "requestAnimationFrame", "raf");
  wrap(window, "setTimeout", "setTimeout");
  wrap(window, "getComputedStyle", "getComputedStyle");
  wrap(Element.prototype, "getBoundingClientRect", "getBoundingClientRect");
  wrap(Element.prototype, "getClientRects", "getClientRects");
  wrap(Element.prototype, "animate", "animate");
  wrap(Element.prototype, "getAnimations", "el.getAnimations");
  wrap(Document.prototype, "getAnimations", "doc.getAnimations");
  wrap(MessagePort.prototype, "postMessage", "port.postMessage");
  wrap(Element.prototype, "scrollIntoView", "scrollIntoView");
  wrap(Element.prototype, "scrollTo", "el.scrollTo");
  const start = performance.now();
  const gaps: { at: number; gap: number }[] = [];
  let last = start;
  const beat = () => {
    const now = performance.now();
    if (now - last > 200)
      gaps.push({ at: Math.round(last - start), gap: Math.round(now - last) });
    last = now;
  };
  window.setInterval(beat, 50);
  let partsAt: number | undefined;
  new MutationObserver(() => {
    if (partsAt === undefined && document.querySelector('[data-glide^="part:"]'))
      partsAt = Math.round(performance.now() - start);
  }).observe(document, { childList: true, subtree: true });
  w.__probe = () => ({
    counts,
    gaps,
    partsAt,
    now: Math.round(performance.now() - start),
  });
}

async function report(page: Page): Promise<unknown> {
  const seen = page.evaluate("window.__probe()");
  const hung = new Promise((done) => setTimeout(() => done("no answer in 20 s"), 20_000));
  return Promise.race([seen, hung]);
}

for (const motion of ["no-preference", "reduce"] as const) {
  test(`probe 739: what holds the Design page, motion ${motion}`, async ({
    page,
    browserName,
  }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: motion });
    await page.addInitScript(watch);
    await page.goto(`${h.base}/settings/design`);
    await page.waitForTimeout(12_000);
    const seen = await report(page);
    const message = `PROBE 739 ${browserName} ${motion} ${JSON.stringify(seen)}`;
    if (browserName === "webkit") throw new Error(message);
    console.log(message);
  });
}
