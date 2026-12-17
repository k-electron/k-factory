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

/** Marks every part of the Design page (or a marked element's children) and returns how many. */
function mark(of: string | null) {
  const root = of ? document.querySelector(`[data-probe="${of}"]`) : null;
  const set = of
    ? [...(root?.children ?? [])]
    : [...document.querySelectorAll('[data-glide^="part:"]')];
  for (const [at, el] of set.entries())
    el.setAttribute("data-probe", `${of ?? "p"}.${at}`);
  return set.length;
}

/** Times a fresh layout of one marked element. */
function time(id: string) {
  const el = document.querySelector<HTMLElement>(`[data-probe="${id}"]`);
  if (!el) return { ms: -1, el: "gone" };
  const describe = `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} "${(el.textContent ?? "").slice(0, 30)}" n=${el.querySelectorAll("*").length}`;
  el.style.display = "none";
  void document.body.offsetHeight;
  el.style.display = "";
  const t = performance.now();
  void document.body.offsetHeight;
  return { ms: Math.round(performance.now() - t), el: describe };
}

test("probe 739: which part of the Design page lays out slowly", async ({
  page,
  browserName,
}) => {
  test.setTimeout(170_000);
  await page.goto(`${h.base}/settings/design`);
  await page.waitForTimeout(15_000);
  const seen: string[] = [];
  const started = Date.now();
  const within = <T>(work: Promise<T>, ms: number) =>
    Promise.race([
      work,
      new Promise<"stuck">((done) => setTimeout(() => done("stuck"), ms)),
    ]);
  let of: string | null = null;
  outer: for (let depth = 0; depth < 6; depth++) {
    const count = await within(page.evaluate(mark, of), 20_000);
    if (count === "stuck") {
      seen.push(`mark ${of} stuck`);
      break;
    }
    let slowest: { id: string; ms: number } | null = null;
    for (let at = 0; at < count; at++) {
      if (Date.now() - started > 130_000) {
        seen.push("out of time");
        break outer;
      }
      const id: string = `${of ?? "p"}.${at}`;
      const took = await within(page.evaluate(time, id), 20_000);
      if (took === "stuck") {
        seen.push(`${id} stuck over 20 s`);
        break outer;
      }
      if (took.ms > 50) seen.push(`${id} ${took.ms}ms ${took.el}`);
      if (!slowest || took.ms > slowest.ms) slowest = { id, ms: took.ms };
    }
    seen.push(`depth ${depth}: ${count} timed, slowest ${slowest?.id} ${slowest?.ms}ms`);
    if (!slowest || slowest.ms < 50) break;
    of = slowest.id;
  }
  const message = `PROBE 739 bisect ${browserName} ${JSON.stringify(seen)}`;
  if (browserName === "webkit") throw new Error(message);
  console.log(message);
});
