import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour, PRIMER_BACKGROUND } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 241 (spec 238, ADR 0046): the Pipeline's finish. A Metro line draws in on its first
 * draw, from the first Stop to Done; the Flow tabs' underline glides to the tab the Owner picks,
 * in that Flow's colour; and while a chip is dragged, the Stops it can reach glow in the Flow's
 * colour. Nothing rises again on a refresh from the Host or a Move, and nothing shifts. Phone
 * first, Chromium only (design language 1.6 and 3.12).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  // Every entrance the page starts: its animation's name and what it is on, a Stop or a segment.
  await context.addInitScript(`
    window.__entered = [];
    addEventListener("animationstart", (event) => {
      // A running Session's ripple (ticket 242) is a loop, not an entrance.
      if (!/^(decor-(?!ripple$)|motion-fade-in$)/.test(event.animationName)) return;
      const el = event.target;
      const stop = el.closest && el.closest("[data-entrance]");
      if (!stop) return;
      // When the first Stop or segment started to rise: the draw-in's frames are counted from here.
      window.__risingFrom ??= performance.now();
      const animation = el.getAnimations().find((a) => a.animationName === event.animationName);
      const timing = animation && animation.effect.getComputedTiming();
      window.__entered.push({
        name: event.animationName,
        on: stop.getAttribute("data-entrance"),
        delay: timing ? Number(timing.delay) : -1,
        duration: timing ? Number(timing.duration) : -1,
        endTime: timing ? Number(timing.endTime) : -1,
      });
    }, true);
  `);
});

test.afterEach(async () => {
  await h.close();
});

interface Entrance {
  name: string;
  /** "stop:<Stage>" for a Stop, "segment:<n>" for a piece of the line. */
  on: string;
  delay: number;
  duration: number;
  endTime: number;
}

const entered = (page: Page) => page.evaluate<Entrance[]>("window.__entered");

/** A Workspace with "Dark mode" and "Search" at Grill and "Export" in the Idea queue. */
async function board(page: Page) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const flows = (await h.state()).flows;
  const grill = flows.find((flow) => flow.name === "Grill");
  const diagnose = flows.find((flow) => flow.name === "Diagnose");
  if (!grill || !diagnose) throw new Error("the default Flows are missing");
  const add = async (title: string, flowId?: string) => {
    const id = (
      await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, { title })
    ).body.id;
    if (flowId) await h.api("POST", `/api/ideas/${id}/moves`, { flowId });
    return id;
  };
  const darkMode = await add("Dark mode", grill.id);
  await add("Search", grill.id);
  await add("Export");
  await page.goto(`${h.base}/w/${ws}`);
  const line = page.getByRole("tabpanel");
  await expect(line.getByRole("region", { name: "Grill", exact: true })).toContainText(
    "Search",
  );
  return { ws, darkMode, grill, diagnose, line };
}

/** The Stops of the shown line, in order from the first Stop to Done. */
const stopNames = (line: Locator) =>
  line
    .locator("[data-stop]")
    .evaluateAll((pills) => pills.map((pill) => pill.getAttribute("data-stop") ?? ""));

const underline = (page: Page) => page.locator('[data-slot="tab-underline"]');

/**
 * Where an underline is drawn, against the Flows tab bar that scrolls sideways and so clips what
 * hangs below it: the part of it the Owner can see, as a share of its height.
 */
const shownShare = (page: Page, which: "glider" | "selected tab") =>
  page.getByRole("tablist", { name: "Flows" }).evaluate((list, which) => {
    const box = list.getBoundingClientRect();
    const bottom = box.top + list.clientTop + list.clientHeight;
    const rect = (() => {
      if (which === "glider")
        return list.querySelector('[data-slot="tab-underline"]')?.getBoundingClientRect();
      const tab = list.querySelector('[role="tab"][data-state="active"]');
      if (!tab) return undefined;
      const after = getComputedStyle(tab, "::after");
      const tabBox = tab.getBoundingClientRect();
      const height = Number.parseFloat(after.height);
      const top = tabBox.bottom + Number.parseFloat(after.bottom) * -1 - height;
      return { top, bottom: top + height, height };
    })();
    if (!rect || rect.height === 0) return 0;
    const seen = Math.max(0, Math.min(rect.bottom, bottom) - Math.max(rect.top, box.top));
    return seen / rect.height;
  }, which);

/** WCAG's contrast ratio between two CSS colours, read back as sRGB through a canvas. */
function contrast(page: Page, one: string, other: string): Promise<number> {
  return page.evaluate(
    ({ one, other }) => {
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("no 2d canvas");
      const luminance = (colour: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0] = [...context.getImageData(0, 0, 1, 1).data].map(
          (c) => {
            const s = c / 255;
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          },
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [a, b] = [luminance(one), luminance(other)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    },
    { one, other },
  );
}

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, the line draws in from the first Stop to Done within 700 ms, shifting nothing`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const { line } = await board(page);
    await page.waitForTimeout(900);
    const stops = await stopNames(line);
    const all = await entered(page);
    const rises = all.filter((each) => each.on.startsWith("stop:"));
    // Each Stop rises once (its pill and what sits beside it, together), in order.
    const firstRise = stops.map((stop) =>
      rises.find((each) => each.on === `stop:${stop}` && each.name === "decor-rise"),
    );
    expect(firstRise.every(Boolean), `every Stop rises: ${stops.join(", ")}`).toBe(true);
    expect(firstRise.map((each) => each?.delay)).toEqual(
      stops.map((_, index) => Math.min(index, 5) * 40),
    );
    for (const rise of rises) expect(rise.endTime).toBeLessThanOrEqual(700);
    // Each segment of the line grows down its axis, as its Stop rises.
    const segments = all.filter((each) => each.on.startsWith("segment:"));
    expect(segments.length).toBeGreaterThanOrEqual(stops.length - 1);
    for (const segment of segments) {
      expect(segment.name).toBe("decor-grow-y");
      expect(segment.endTime).toBeLessThanOrEqual(700);
    }

    expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  });
}

test("a refresh from the Host and a Move start no new entrance", async ({ page }) => {
  const { ws, darkMode, line } = await board(page);
  await page.waitForTimeout(900);
  const before = (await entered(page)).length;
  expect(before).toBeGreaterThan(0);
  const state = await h.state();
  const grill = state.stages.find((stage) => stage.name === "Grill");
  const spec = state.stages.find((stage) => stage.name === "Spec");
  const toSpec = grill?.routes.find((route) => route.toStageId === spec?.id);
  if (!toSpec) throw new Error("Grill has no Route to Spec");
  const shift = await shiftDuring(page, async () => {
    // New state from the Host: an Idea added on another Device.
    await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: "Offline mode" });
    await expect(page.getByRole("button", { name: "Offline mode" })).toBeVisible();
    // A Move: the board's glide owns it (ticket 188).
    await h.api("POST", `/api/ideas/${darkMode}/moves`, { route: toSpec.id });
    await expect(
      line.getByRole("region", { name: "Spec", exact: true }).getByRole("button", {
        name: "Dark mode",
      }),
    ).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  expect((await entered(page)).length).toBe(before);
});

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, the Flow tab's underline slides to the tab picked, in its Flow's colour`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const { grill, diagnose } = await board(page);
    const tab = (name: string) => page.getByRole("tab", { name: new RegExp(name) });
    const bar = underline(page);
    await expect(bar).toBeVisible();
    // It sits under the selected tab, in its Flow's colour, reading 3:1 on the page.
    const sitsUnder = async (name: string) => {
      const a = await tab(name).boundingBox();
      const b = await bar.boundingBox();
      if (!a || !b) throw new Error("not on screen");
      expect(Math.abs(b.x - a.x)).toBeLessThan(1);
      expect(Math.abs(b.width - a.width)).toBeLessThan(1);
    };
    await sitsUnder("Grill");
    // Drawn inside the tab bar, not clipped by its sideways scroll.
    expect(await shownShare(page, "glider")).toBe(1);
    const colourOf = (color: string) => computedColour(page, `var(--flow-${color})`);
    await expect(bar).toHaveCSS("background-color", await colourOf(grill.color));
    expect(
      await contrast(page, await colourOf(grill.color), PRIMER_BACKGROUND[scheme]),
    ).toBeGreaterThanOrEqual(3);

    await page.waitForTimeout(900);
    const shift = await shiftDuring(page, async () => {
      await tab("Diagnose").click();
      await expect(page.getByRole("tabpanel")).toContainText("Diagnose");
    });
    expect(shift).toBeLessThan(0.001);
    await sitsUnder("Diagnose");
    expect(await shownShare(page, "glider")).toBe(1);
    const diagnoseColour = await colourOf(diagnose.color);
    await expect(bar).toHaveCSS("background-color", diagnoseColour);
    expect(
      await contrast(page, diagnoseColour, PRIMER_BACKGROUND[scheme]),
    ).toBeGreaterThanOrEqual(3);
    // It slid there by transform, over the opening motion.
    const slides = (await recorded(page)).filter((each) => each.on === "tab-underline");
    expect(slides.flatMap((each) => each.properties)).toContain("transform");
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  });
}

test("a Flow tab's line draws in the first time it is shown, and not again", async ({
  page,
}) => {
  await board(page);
  await page.waitForTimeout(900);
  const stopsRisen = async () =>
    (await entered(page)).filter((each) => each.on.startsWith("stop:")).length;
  const onFirstDraw = await stopsRisen();
  await page.getByRole("tab", { name: /Diagnose/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Diagnose");
  await page.waitForTimeout(900);
  const afterDiagnose = await stopsRisen();
  expect(afterDiagnose).toBeGreaterThan(onFirstDraw);
  await page.getByRole("tab", { name: /Grill/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Search");
  await page.waitForTimeout(900);
  expect(await stopsRisen()).toBe(afterDiagnose);
});

async function centre(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Holds a finger on `from` until it lifts, and carries it part way to `to`, still held. */
async function holdAndCarry(page: Page, from: Locator, to: Locator) {
  const a = await centre(from);
  const b = await centre(to);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await touch("touchStart", a.x, a.y);
  await page.waitForTimeout(500);
  for (let step = 1; step <= 8; step++) {
    await touch(
      "touchMove",
      a.x + ((b.x - a.x) * step) / 12,
      a.y + ((b.y - a.y) * step) / 12,
    );
  }
  return {
    /** Lets go at `to`. */
    drop: async () => {
      for (let step = 9; step <= 12; step++)
        await touch(
          "touchMove",
          a.x + ((b.x - a.x) * step) / 12,
          a.y + ((b.y - a.y) * step) / 12,
        );
      await touch("touchEnd", b.x, b.y);
    },
    /** Lets go where nothing takes it: back where it started. */
    cancel: async () => {
      await touch("touchMove", a.x, a.y);
      await touch("touchEnd", a.x, a.y);
    },
  };
}

/** For each Stop of the shown line: whether it is reachable, and whether its glow is on. */
const glows = (line: Locator) =>
  line.locator("[data-stop]").evaluateAll((pills) =>
    pills.map((pill) => {
      const glow = pill.parentElement?.querySelector(':scope > [data-slot="reach-glow"]');
      return {
        stop: pill.getAttribute("data-stop"),
        reachable: pill.hasAttribute("data-reachable"),
        on: glow?.hasAttribute("data-on") ?? false,
      };
    }),
  );

/** Whether every glow on the shown line has faded out. */
const allFaded = (line: Locator) =>
  line
    .locator('[data-slot="reach-glow"]')
    .evaluateAll((all) => all.every((glow) => getComputedStyle(glow).opacity === "0"));

for (const end of ["drop", "cancel"] as const) {
  test(`while a chip is held, reachable Stops glow in the Flow's colour; a ${end} fades the glow`, async ({
    page,
  }) => {
    const { grill, line } = await board(page);
    await page.waitForTimeout(900);
    const chip = page.getByRole("button", { name: "Dark mode", exact: true });
    await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
    const spec = line
      .getByRole("region", { name: "Spec", exact: true })
      .locator("[data-stop]");
    let ended = async () => {};
    const shift = await shiftDuring(page, async () => {
      const held = await holdAndCarry(page, chip, spec);
      ended = held[end];
      await expect(spec).toHaveAttribute("data-reachable", "");
    });
    expect(shift).toBeLessThan(0.001);
    const during = await glows(line);
    // Only the reachable Stops glow, and some don't: the rest dim as before (3.6).
    expect(during.filter((each) => each.reachable).length).toBeGreaterThan(0);
    expect(during.filter((each) => !each.reachable).length).toBeGreaterThan(0);
    for (const each of during) expect(each.on, `${each.stop}`).toBe(each.reachable);
    const lit = line.locator('[data-slot="reach-glow"][data-on]').first();
    await expect(lit).toHaveCSS("opacity", "1");
    expect(await lit.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      await computedColour(
        page,
        `color-mix(in oklch, var(--flow-${grill.color}) calc(var(--decor-wash-alpha) * 100%), transparent)`,
      ),
    );

    await ended();
    await expect.poll(() => allFaded(line)).toBe(true);
    const glowMoves = (await recorded(page)).filter((each) => each.on === "reach-glow");
    expect(glowMoves.length).toBeGreaterThan(0);
    for (const move of glowMoves) expect(move.properties).toEqual(["opacity"]);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  });
}

test("under reduced motion the line fades in together at close, the underline cross-fades and the glow fades", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { line } = await board(page);
  await page.waitForTimeout(500);
  const all = await entered(page);
  expect(all.length).toBeGreaterThan(0);
  for (const each of all)
    expect(each).toEqual(
      expect.objectContaining({ name: "motion-fade-in", delay: 0, duration: 200 }),
    );

  // No underline slides: each tab's own underline cross-fades at close.
  await expect(underline(page)).toBeHidden();
  const diagnose = page.getByRole("tab", { name: /Diagnose/ });
  await diagnose.click();
  await expect(page.getByRole("tabpanel")).toContainText("Diagnose");
  const after = () =>
    diagnose.evaluate((el) => {
      const style = getComputedStyle(el, "::after");
      return {
        opacity: style.opacity,
        property: style.transitionProperty,
        duration: style.transitionDuration,
      };
    });
  await expect
    .poll(after)
    .toEqual({ opacity: "1", property: "opacity", duration: "0.2s" });
  expect(await shownShare(page, "selected tab")).toBe(1);

  await page.getByRole("tab", { name: /Grill/ }).click();
  await expect(line).toContainText("Search");
  await page.waitForTimeout(500);
  const held = await holdAndCarry(
    page,
    page.getByRole("button", { name: "Dark mode", exact: true }),
    line.getByRole("region", { name: "Spec", exact: true }),
  );
  await expect(page.locator('[data-slot="reach-glow"][data-on]').first()).toHaveCSS(
    "opacity",
    "1",
  );
  await held.cancel();
  await expect.poll(() => allFaded(line)).toBe(true);
  const moved = await recorded(page);
  for (const each of moved.filter((m) => m.kind !== "transition"))
    expect({ on: each.on, properties: each.properties }).toEqual({
      on: each.on,
      properties: ["opacity"],
    });
  expect(moved.filter((each) => each.durationMs === 0)).toEqual([]);
});

test("the line's first draw, a tab switch and a drag block no frame for long", async ({
  page,
}) => {
  // The page's own start held up for 150 ms, as a loaded runner holds it (issue 337): a long
  // frame before the line rises is the page's cost, not the draw-in's.
  await page.context().addInitScript(`
    addEventListener("DOMContentLoaded", () => {
      const end = performance.now() + 150;
      while (performance.now() < end);
    });
  `);
  const { line } = await board(page);
  // Counted while the line rises (design language 1.6 rule 10, "while something moves"): from
  // its first entrance for the 700 ms the draw-in takes at most, so the page's own start and
  // first render, before anything moves, are not the draw-in's.
  await expect
    .poll(() => page.evaluate(() => (window as { __risingFrom?: number }).__risingFrom))
    .toBeGreaterThan(0);
  const whileItRises = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const from = (window as unknown as { __risingFrom: number }).__risingFrom;
        let most = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (entry.startTime >= from)
              most = Math.max(
                most,
                (entry as unknown as { blockingDuration: number }).blockingDuration,
              );
        }).observe({ type: "long-animation-frame", buffered: true });
        setTimeout(() => done(most), Math.max(0, from + 700 - performance.now()));
      }),
  );
  expect(whileItRises).toBeLessThan(100);
  await page.waitForTimeout(900);
  const blocked = await longestBlockDuring(page, async () => {
    await page.getByRole("tab", { name: /Diagnose/ }).click();
    await page.waitForTimeout(800);
    await page.getByRole("tab", { name: /Grill/ }).click();
    await expect(line).toContainText("Search");
    const held = await holdAndCarry(
      page,
      page.getByRole("button", { name: "Dark mode", exact: true }),
      line.getByRole("region", { name: "Spec", exact: true }),
    );
    await page.waitForTimeout(300);
    await held.cancel();
  });
  expect(blocked).toBeLessThan(100);
});
