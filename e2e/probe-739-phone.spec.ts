/**
 * PROBE for issue 739, removed before merge: what WebKit under Playwright 1.66 does on the Design
 * page, where its specs time out "waiting for element to be stable". It runs on WebKit only and
 * fails on purpose, carrying what it saw in its message, since CI shows a failure's text.
 */
import { resolve } from "node:path";
import { type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context, browserName }) => {
  test.skip(browserName !== "webkit", "a probe of WebKit only");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

/** What the page shows about its frames, with a guard should the page not answer at all. */
async function look(page: Page): Promise<unknown> {
  const seen = page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        const tick = () => {
          frames++;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        const main = document.querySelector("main");
        const tops: number[] = [];
        const sample = setInterval(() => tops.push(main?.scrollTop ?? -1), 100);
        setTimeout(() => {
          clearInterval(sample);
          const describe = (el: Element | null | undefined) =>
            el
              ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${
                  el.getAttribute("data-slot") ? `[${el.getAttribute("data-slot")}]` : ""
                }.${String(el.className).slice(0, 60)}`
              : "none";
          const animations = document.getAnimations().map((a) => ({
            kind: a.constructor.name,
            name:
              (a as CSSAnimation).animationName ??
              (a as CSSTransition).transitionProperty,
            state: a.playState,
            iterations: a.effect?.getTiming().iterations,
            target: describe((a.effect as KeyframeEffect | null)?.target),
            pseudo: (a.effect as KeyframeEffect | null)?.pseudoElement ?? null,
          }));
          done({
            framesIn1s: frames,
            visibility: document.visibilityState,
            focus: document.hasFocus(),
            rootAttrs: [...document.documentElement.attributes].map(
              (x) => `${x.name}=${x.value}`,
            ),
            activeViewTransition: Boolean(
              (document as unknown as { activeViewTransition?: unknown })
                .activeViewTransition,
            ),
            parts: document.querySelectorAll('[data-glide^="part:"]').length,
            scrollTops: tops,
            animationCount: animations.length,
            animations: animations.slice(0, 25),
          });
        }, 1000);
      }),
  );
  const hung = new Promise((done) =>
    setTimeout(() => done("evaluate did not answer in 8 s"), 8000),
  );
  return Promise.race([seen, hung]);
}

test("probe 739: frames and motion on the Design page", async ({ page }) => {
  test.setTimeout(120_000);
  const report: Record<string, unknown> = {};
  const logged: string[] = [];
  page.on("console", (m) => logged.push(`${m.type()}: ${m.text().slice(0, 200)}`));
  page.on("pageerror", (e) => logged.push(`pageerror: ${String(e).slice(0, 200)}`));
  for (const path of ["/settings", "/settings/design", "/settings/design#sections"]) {
    await page.goto(`${h.base}${path}`);
    await page.waitForTimeout(1500);
    report[path] = await look(page);
    const h1 = page.getByRole("heading", { level: 1 });
    const boxes: unknown[] = [];
    for (let i = 0; i < 3; i++) {
      boxes.push(
        await Promise.race([
          h1
            .boundingBox({ timeout: 3000 })
            .catch((e) => `boundingBox: ${String(e).slice(0, 80)}`),
          new Promise((done) => setTimeout(() => done("boundingBox hung"), 4000)),
        ]),
      );
    }
    report[`${path} h1 boxes`] = boxes;
  }
  report.console = logged.slice(0, 30);
  throw new Error(`PROBE 739 ${JSON.stringify(report)}`);
});
