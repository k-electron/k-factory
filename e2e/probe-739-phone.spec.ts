/**
 * PROBE for issue 739, removed before merge: what holds WebKit's main thread under Playwright
 * 1.66 when the Design page draws its parts after opening without an address. It fails on purpose
 * on WebKit, carrying what it saw in its message, since CI shows a failure's text.
 */
import { resolve } from "node:path";
import { test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context, browserName }) => {
  // Chromium's counts, taken on the build box with 1.65: no gap over 200 ms, parts drawn at
  // about 310 ms, 607 getComputedStyle, 118 getBoundingClientRect, 5 rAF, 17 port messages.
  test.skip(
    browserName !== "webkit" && !process.env.PROBE_LOCAL,
    "a probe of WebKit only",
  );
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

/** Times a fresh layout of each part of the Design page, then of the slowest one's children, four levels down. */
function bisect() {
  const describe = (el: Element) =>
    `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}.${String(el.className).slice(0, 50)} "${(el.textContent ?? "").slice(0, 30)}" n=${el.querySelectorAll("*").length}`;
  const relayout = (el: HTMLElement) => {
    el.style.display = "none";
    void document.body.offsetHeight;
    el.style.display = "";
    const t = performance.now();
    void document.body.offsetHeight;
    return Math.round(performance.now() - t);
  };
  const levels: { ms: number; el: string }[][] = [];
  let set = [...document.querySelectorAll<HTMLElement>('[data-glide^="part:"]')];
  for (let depth = 0; depth < 5 && set.length > 0; depth++) {
    const timed = set.map((el) => ({ el, ms: relayout(el) })).sort((a, b) => b.ms - a.ms);
    levels.push(timed.slice(0, 4).map(({ el, ms }) => ({ ms, el: describe(el) })));
    set = [...(timed[0]?.el.children ?? [])].filter(
      (c): c is HTMLElement => c instanceof HTMLElement,
    );
  }
  return levels;
}

test("probe 739: which part of the Design page lays out slowly", async ({
  page,
  browserName,
}) => {
  test.setTimeout(150_000);
  await page.goto(`${h.base}/settings/design`);
  await page.waitForTimeout(20_000);
  const seen = await Promise.race([
    page.evaluate(bisect),
    new Promise((done) => setTimeout(() => done("no answer in 90 s"), 90_000)),
  ]);
  const message = `PROBE 739 bisect ${browserName} ${JSON.stringify(seen)}`;
  if (browserName === "webkit") throw new Error(message);
  console.log(message);
});
