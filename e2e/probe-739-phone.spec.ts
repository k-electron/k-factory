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
const OVERRIDES: [string, string][] = [
  ["none", ""],
  [
    "grid to block",
    "*{grid-template-columns:none!important;grid-template-rows:none!important}.grid,[class*=grid]{display:block!important}",
  ],
  ["flex to block", ".flex,[class*=flex]{display:block!important}"],
  ["grid and flex to block", "*{display:block!important}"],
  ["min sizes 0", "*,*::before,*::after{min-width:0!important;min-height:0!important}"],
  ["overflow visible", "*,*::before,*::after{overflow:visible!important}"],
  ["position static", "*,*::before,*::after{position:static!important}"],
  [
    "sizes auto",
    "*,*::before,*::after{width:auto!important;height:auto!important;max-width:none!important;max-height:none!important}",
  ],
  [
    "aspect and contain",
    "*,*::before,*::after{aspect-ratio:auto!important;contain:none!important}",
  ],
  ["no pseudo boxes", "*::before,*::after{content:none!important}"],
  ["sheets off", "!sheets"],
  ["mask", "*,*::before,*::after{mask:none!important;-webkit-mask:none!important}"],
];

/**
 * With one override in place, times the style recalc and then the layout that follow toggling the
 * first heading. "!sheets" turns every style sheet off for the timing; "!has" deletes every rule
 * whose selector holds :has(), for good.
 */
function time([name, css]: [string, string]) {
  const style = document.createElement("style");
  const sheets = [...document.styleSheets];
  if (css === "!sheets") for (const sheet of sheets) sheet.disabled = true;
  else if (css === "!has") {
    let gone = 0;
    const strip = (rules: CSSRuleList) => {
      for (let at = rules.length - 1; at >= 0; at--) {
        const rule = rules[at];
        if (!rule) continue;
        if (rule instanceof CSSStyleRule && rule.selectorText.includes(":has(")) {
          if (rule.parentRule) (rule.parentRule as CSSGroupingRule).deleteRule(at);
          else rule.parentStyleSheet?.deleteRule(at);
          gone++;
        } else if ("cssRules" in rule) strip((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of sheets) strip(sheet.cssRules);
    name = `${name} (${gone} rules)`;
  } else {
    style.textContent = css;
    document.head.append(style);
  }
  void document.body.offsetHeight;
  const heading = document.querySelector<HTMLElement>("h2");
  const once = () => {
    if (heading) heading.style.display = heading.style.display === "none" ? "" : "none";
    const t = performance.now();
    if (heading) void getComputedStyle(heading).display;
    const styled = performance.now();
    void document.body.offsetHeight;
    return `${Math.round(styled - t)}+${Math.round(performance.now() - styled)}`;
  };
  const ms = [once()];
  style.remove();
  if (css === "!sheets") for (const sheet of sheets) sheet.disabled = false;
  void document.body.offsetHeight;
  return `${name} ${ms.join(" / ")} ms (style+layout)`;
}

test("probe 739: which CSS feature makes the Design page lay out slowly", async ({
  page,
  browserName,
}) => {
  test.setTimeout(300_000);
  await page.goto(`${h.base}/settings/design`);
  await page.waitForTimeout(15_000);
  const seen: string[] = [
    `elements ${await page.evaluate(() => document.querySelectorAll("*").length)}`,
  ];
  const started = Date.now();
  for (const [name, css] of OVERRIDES) {
    if (Date.now() - started > 250_000) {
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
