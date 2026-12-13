import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { cssTimeInMs } from "../web/src/motion.ts";
import { computedColour } from "./colour.ts";
import { chromiumOnly } from "./engines.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 245 (spec 238, ADR 0046): a meter marks its lines on its track, its fill brightens
 * towards its tip within its level's colour, and it glows once in its new level's colour as a
 * reading crosses a line. The Owner's lines, Dec 10: context turns amber at 15% and red at 25%
 * and usage steps up at 75% and again at 90%. The stand-in's replies fill the context 8%, 16%, 24% and 32%: a first
 * reading, a crossing, a reading within its level and a crossing.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

/** Sends `line` and waits for its reply in the Session's pane. */
async function send(sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await expect.poll(() => h.screen(sessionId)).toContain(`got: ${line}`);
}

/** What the stand-in's status line reports as the plan's usage from its next reply on. */
function rateLimits(fiveHour: number): void {
  const now = Math.floor(Date.now() / 1000);
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: fiveHour, resets_at: now + 3600 },
      seven_day: { used_percentage: 10, resets_at: now + 86_400 },
    }),
  );
}

const contextMeter = (scope: Page | Locator) =>
  scope.getByRole("meter", { name: "Context fill" });
const planMeter = (scope: Page | Locator) =>
  scope.getByRole("meter", { name: "Plan usage" });

/** How many times a meter has glowed since the page loaded. */
const glows = async (page: Page) =>
  (await recorded(page)).filter((each) => each.on === "meter-glow").length;

/** Waits for `meter` to read `value`, and a moment more for a glow to start if one will. */
async function reads(meter: Locator, value: number): Promise<void> {
  await expect(meter).toHaveAttribute("aria-valuenow", String(value));
  await meter.page().waitForTimeout(150);
}

/** A colour in the browser as its sRGB channels, 0 to 255. */
type Rgb = [number, number, number];

const toRgb = (css: string): Rgb => {
  const [r = 0, g = 0, b = 0] = (css.match(/[\d.]+/g) ?? []).map(Number);
  return [r, g, b];
};

/** The pixels along the middle row of `meter`'s track, in device pixels, left to right. */
async function trackRow(meter: Locator): Promise<{ pixels: Rgb[]; scale: number }> {
  const page = meter.page();
  await meter.scrollIntoViewIfNeeded();
  const box = await meter.boundingBox();
  if (!box) throw new Error("the meter has no box");
  const shot = await page.screenshot({ clip: box });
  return page.evaluate(
    async ({ png, width }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("no 2d canvas");
      context.drawImage(image, 0, 0);
      const row = context.getImageData(
        0,
        Math.floor(image.height / 2),
        image.width,
        1,
      ).data;
      const pixels: [number, number, number][] = [];
      for (let at = 0; at < row.length; at += 4)
        pixels.push([row[at] ?? 0, row[at + 1] ?? 0, row[at + 2] ?? 0]);
      return { pixels, scale: image.width / width };
    },
    { png: shot.toString("base64"), width: box.width },
  );
}

const linear = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: Rgb) =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** A colour in OKLCH: lightness 0 to 1, chroma, and hue in degrees. */
function oklch([r, g, b]: Rgb): { l: number; c: number; h: number } {
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808186766 * s;
  return {
    l: L,
    c: Math.hypot(a, bb),
    h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
  };
}

const hueApart = (a: number, b: number) =>
  Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/**
 * Each tick's contrast with the track beside it, at `lines` (percent) and with the track read
 * at `trackAt` (percent), where no tick and no fill lies.
 */
async function tickContrast(meter: Locator, lines: number[], trackAt: number) {
  const { pixels, scale } = await trackRow(meter);
  const box = await meter.boundingBox();
  const width = box?.width ?? 0;
  const pixelAt = (percent: number) =>
    pixels[Math.round(((percent / 100) * width - 0.5) * scale + scale / 2)] ?? [0, 0, 0];
  const track = pixelAt(trackAt);
  return lines.map((line) => contrast(pixelAt(line), track));
}

test("a Session's context meter marks 15% and 25%, and glows once at each crossing", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const meter = contextMeter(page.getByRole("banner"));
  const ticks = meter.locator("[data-slot=meter-line]");
  await expect(ticks).toHaveCount(2);
  const box = await meter.boundingBox();
  for (const [i, line] of [15, 25].entries()) {
    const tick = await ticks.nth(i).boundingBox();
    expect((tick?.x ?? 0) + (tick?.width ?? 0) / 2 - (box?.x ?? 0)).toBeCloseTo(
      ((box?.width ?? 0) * line) / 100,
      0,
    );
  }

  // The first reading is a first draw, not a crossing.
  await send(sessionId, "one");
  await reads(meter, 8);
  expect(await glows(page)).toBe(0);

  // 8% to 16% crosses into attention: one glow, in the attention colour, with nothing shifted.
  const shift = await shiftDuring(page, async () => {
    await send(sessionId, "two");
    await reads(meter, 16);
  });
  expect(shift).toBeLessThan(0.001);
  expect(await glows(page)).toBe(1);
  const glow = page.getByRole("banner").locator("[data-slot=meter-glow]");
  expect(await glow.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    await computedColour(
      page,
      "color-mix(in oklch, var(--status-attention) calc(var(--decor-wash-alpha) * 100%), transparent)",
    ),
  );
  // It glows and rests: under a second, by opacity.
  const [moment] = (await recorded(page)).filter((each) => each.on === "meter-glow");
  expect(moment?.properties).toEqual(["opacity"]);
  expect(moment?.durationMs).toBeGreaterThan(0);
  expect(moment?.durationMs).toBeLessThan(1000);
  await expect.poll(() => glow.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");

  // 24% stays within attention: no glow.
  await send(sessionId, "three");
  await reads(meter, 24);
  expect(await glows(page)).toBe(1);

  // 32% crosses into danger: one more, in the danger colour.
  await send(sessionId, "four");
  await reads(meter, 32);
  expect(await glows(page)).toBe(2);
  expect(await glow.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    await computedColour(
      page,
      "color-mix(in oklch, var(--destructive) calc(var(--decor-wash-alpha) * 100%), transparent)",
    ),
  );

  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("a page that opens on a reading past a line doesn't glow", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await send(sessionId, "one");
  await send(sessionId, "two");
  await page.reload();
  await reads(contextMeter(page.getByRole("banner")), 16);
  expect(await glows(page)).toBe(0);
});

test("the fill brightens towards its tip and stays its level's hue", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  for (const line of ["one", "two", "three", "four"]) await send(sessionId, line);
  await reads(contextMeter(page.getByRole("banner")), 32);
  await page.getByRole("button", { name: "Context fill details" }).click();
  const detail = page.getByRole("dialog", { name: "Context fill" });
  const meter = contextMeter(detail);
  await expect(meter).toBeVisible();
  // The popover's own entrance has settled.
  await page.waitForTimeout(500);

  const { pixels, scale } = await trackRow(meter);
  const width = (await meter.boundingBox())?.width ?? 0;
  // The fill's own pixels, clear of its rounded start and its tip's edge.
  const fill = pixels.slice(Math.ceil(4 * scale), Math.floor((0.32 * width - 1) * scale));
  expect(fill.length).toBeGreaterThan(20);
  const level = oklch(toRgb(await computedColour(page, "var(--destructive)")));
  for (const pixel of fill) expect(hueApart(oklch(pixel).h, level.h)).toBeLessThan(8);
  const start = oklch(fill[0] ?? [0, 0, 0]);
  const tip = oklch(fill.at(-1) ?? [0, 0, 0]);
  expect(tip.l - start.l).toBeGreaterThan(0.03);
});

for (const scheme of ["light", "dark"] as const) {
  test(
    `Home's plan meter marks 75% and 90% at 3:1 and glows once crossing 75% (${scheme})`,
    chromiumOnly("WebKit draws the ticks under 3:1, issue 510"),
    async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: scheme });
      rateLimits(70);
      const sessionId = await openGrillSession(h, page);
      await send(sessionId, "one");
      await expect
        .poll(async () => (await h.state()).plan.fiveHour?.usedPercentage ?? null)
        .toBe(70);

      await page.goto(h.base);
      const meter = planMeter(page.getByRole("banner"));
      await reads(meter, 70);
      await expect(meter.locator("[data-slot=meter-line]")).toHaveCount(2);
      for (const ratio of await tickContrast(meter, [75, 90], 82.5))
        expect(ratio).toBeGreaterThanOrEqual(3);
      expect(await glows(page)).toBe(0);
      await testInfo.attach(`plan meter at 70% (${scheme})`, {
        body: await page.getByRole("banner").screenshot(),
        contentType: "image/png",
      });

      rateLimits(80);
      const shift = await shiftDuring(page, async () => {
        await send(sessionId, "two");
        await reads(meter, 80);
      });
      expect(shift).toBeLessThan(0.001);
      expect(await glows(page)).toBe(1);
      await testInfo.attach(`plan meter crossing 75% (${scheme})`, {
        body: await page.getByRole("banner").screenshot(),
        contentType: "image/png",
      });
      expect(outsideTheRule(await recorded(page))).toEqual([]);
    },
  );
}

test("under reduced motion the glow still fades in and out, at close", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sessionId = await openGrillSession(h, page);
  const meter = contextMeter(page.getByRole("banner"));
  await send(sessionId, "one");
  await reads(meter, 8);
  await send(sessionId, "two");
  await reads(meter, 16);
  // The build writes 200ms as .2s, so the unit is read, not assumed.
  const close = cssTimeInMs(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue(
        "--motion-close-duration",
      ),
    ),
  );
  const moments = (await recorded(page)).filter((each) => each.on === "meter-glow");
  expect(moments).toHaveLength(1);
  expect(moments[0]?.properties).toEqual(["opacity"]);
  expect(moments[0]?.durationMs).toBe(2 * close);
});
