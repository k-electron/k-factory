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

/** CSS that turns one feature off across the page, to see which one makes WebKit's layout slow. */
const OVERRIDES: Record<string, string> = {
  none: "",
  "text-wrap": "*,*::before,*::after{text-wrap:wrap!important}",
  container: "*{container-type:normal!important}",
  "field-sizing": "*{field-sizing:fixed!important}",
  motion:
    "*,*::before,*::after{transition-property:none!important;animation-name:none!important}",
  effects:
    "*,*::before,*::after{backdrop-filter:none!important;filter:none!important;box-shadow:none!important}",
  mask: "*,*::before,*::after{mask:none!important;-webkit-mask:none!important}",
  anchor: "*{anchor-name:none!important;position-anchor:auto!important}",
  "font-sans": "*,*::before,*::after{font-family:sans-serif!important}",
  "font-features":
    "*,*::before,*::after{font-feature-settings:normal!important;font-variant:normal!important}",
  "no-glide":
    "[data-glide]{view-transition-name:none!important;transform:none!important}",
};

/** With one override in place, times a fresh layout after toggling the first heading. */
function time([name, css]: [string, string]) {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  void document.body.offsetHeight;
  const heading = document.querySelector<HTMLElement>("h2");
  const once = () => {
    if (heading) heading.style.display = heading.style.display === "none" ? "" : "none";
    const t = performance.now();
    void document.body.offsetHeight;
    return Math.round(performance.now() - t);
  };
  const ms = [once(), once()];
  style.remove();
  void document.body.offsetHeight;
  return `${name} ${ms.join("/")}ms`;
}

test("probe 739: which CSS feature makes the Design page lay out slowly", async ({
  page,
  browserName,
}) => {
  test.setTimeout(170_000);
  await page.goto(`${h.base}/settings/design`);
  await page.waitForTimeout(15_000);
  const seen: string[] = [
    `elements ${await page.evaluate(() => document.querySelectorAll("*").length)}`,
  ];
  const started = Date.now();
  for (const [name, css] of [
    ...Object.entries(OVERRIDES),
    ["none again", ""] as [string, string],
  ]) {
    if (Date.now() - started > 130_000) {
      seen.push("out of time");
      break;
    }
    const took = await Promise.race([
      page.evaluate(time, [name, css] as [string, string]),
      new Promise<string>((done) =>
        setTimeout(() => done(`${name} stuck over 25 s`), 25_000),
      ),
    ]);
    seen.push(took);
    if (took.includes("stuck")) break;
  }
  const message = `PROBE 739 features ${browserName} ${JSON.stringify(seen)}`;
  if (browserName === "webkit") throw new Error(message);
  console.log(message);
});
