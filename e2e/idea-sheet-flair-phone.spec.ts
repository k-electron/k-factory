import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";
import { seedWorkspace } from "./sheet.ts";

/**
 * Ticket 243 (spec 238, ADR 0046): the Idea sheet opens in its Flow's colour. Its header carries
 * a soft wash in the Idea's Flow colour (Decor blue for an Idea in the Idea queue), the text over
 * it still reads at 4.5:1, and once the sheet has slid up its sections rise in, 40 ms apart, on
 * opening only. The sheet's top edge only slides; nothing shifts. Phone first, Chromium only
 * (design language 2.1, 1.6 and 3.12).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  // The moment of the tap, and every entrance started inside the sheet with when it ends.
  await context.addInitScript(`
    window.__openedAt = 0;
    window.__rises = [];
    window.__cut = [];
    window.__sheetMoved = [];
    const inSheet = (el) => el.closest && el.closest('[data-slot="drawer-popup"]');
    addEventListener("transitionrun", (event) => {
      if (inSheet(event.target)) window.__sheetMoved.push(event.propertyName);
    }, true);
    addEventListener("animationstart", (event) => {
      if (inSheet(event.target)) window.__sheetMoved.push(event.animationName);
    }, true);
    addEventListener("animationcancel", (event) => {
      if (/^decor-/.test(event.animationName)) window.__cut.push(event.animationName + " on " + (event.target.getAttribute("data-slot") || event.target.tagName) + " " + event.elapsedTime);
    }, true);
    // The sheet starts to open: the first frame of its slide, the tap's answer. The phone's
    // sheet, a Base UI Drawer, slides by transition (ticket 404).
    addEventListener("transitionstart", (event) => {
      const el = event.target;
      if (!window.__openedAt && el.getAttribute && el.getAttribute("data-slot") === "drawer-popup")
        window.__openedAt = Number(el.getAnimations()[0]?.startTime ?? document.timeline.currentTime);
    }, true);
    addEventListener("animationstart", (event) => {
      if (!/^(decor-|motion-fade-in$)/.test(event.animationName)) return;
      const el = event.target;
      if (!el.closest || !el.closest('[data-slot="drawer-popup"]')) return;
      if (el.getAttribute("data-slot") === "drawer-popup") return;
      const animation = el.getAnimations().find((a) => a.animationName === event.animationName);
      const timing = animation && animation.effect.getComputedTiming();
      window.__rises.push({
        name: event.animationName,
        on: el.getAttribute("aria-label") || el.getAttribute("data-slot") || el.tagName,
        delay: timing ? Number(timing.delay) : -1,
        duration: timing ? Number(timing.duration) : -1,
        endsAt: animation ? Number(animation.startTime) + Number(timing.endTime) : -1,
      });
    }, true);
  `);
});

test.afterEach(async () => {
  await h.close();
});

interface Rise {
  name: string;
  on: string;
  delay: number;
  duration: number;
  /** On the document's timeline, like the tap's time stamp. */
  endsAt: number;
}

const rises = (page: Page) => page.evaluate<Rise[]>("window.__rises");
/** Every transition and animation that ran inside the sheet, by what it moved. */
const sheetMoved = (page: Page) => page.evaluate<string[]>("window.__sheetMoved");
const openedAt = (page: Page) => page.evaluate<number>("window.__openedAt");

/** A Workspace with "Map the moon" on the Wayfinder Flow and "Export" in the Idea queue. */
async function workspace(page: Page) {
  const ws = (await seedWorkspace(h)).id;
  const wayfinder = (await h.state()).flows.find((flow) => flow.name === "Wayfinder");
  if (!wayfinder) throw new Error("the default Flows are missing Wayfinder");
  const mapTheMoon = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Map the moon",
    })
  ).body.id;
  await h.api("POST", `/api/ideas/${mapTheMoon}/moves`, { flowId: wayfinder.id });
  const exportId = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Export",
    })
  ).body.id;
  // Both have their Issue before the sheet opens, so each opens with the sections it keeps.
  await expect
    .poll(async () =>
      (await h.state()).ideas
        .filter((idea) => [mapTheMoon, exportId].includes(idea.id))
        .every((idea) => idea.issue !== ""),
    )
    .toBe(true);
  await page.goto(`${h.base}/w/${ws}`);
  await expect(page.getByRole("button", { name: "Export", exact: true })).toBeVisible();
  return { ws, mapTheMoon, wayfinder };
}

/** Taps the Idea's chip, on the Wayfinder tab when it is on that Flow. */
async function openSheet(page: Page, which: "Wayfinder" | "Idea queue") {
  const title = which === "Wayfinder" ? "Map the moon" : "Export";
  if (which === "Wayfinder") {
    await page.getByRole("tab", { name: /Wayfinder/ }).click();
    await expect(page.getByRole("tabpanel")).toContainText(title);
    await page.waitForTimeout(900);
  }
  await page.getByRole("button", { name: title, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: title });
  await expect(sheet).toBeVisible();
  return sheet;
}

const header = (sheet: Locator) => sheet.locator('[data-slot="sheet-header"]');

/**
 * The colour at the very top of the sheet's header, and the colour a wash of `hue` at the wash
 * alpha shows over the sheet, both as the screen draws them.
 */
async function washAgainst(page: Page, sheet: Locator, hue: string) {
  await sheet.evaluate((el, hue) => {
    const probe = document.createElement("div");
    probe.id = "wash-probe";
    // The wash over the header's own ground, a band (ticket 351). At the sheet's top right, by
    // the header, where the screen always shows it: at the sheet's foot it could sit below the
    // iPhone's screen (issue 762).
    const wash = `color-mix(in oklch, ${hue} calc(var(--decor-wash-alpha) * 100%), transparent)`;
    probe.style.cssText = `position:absolute;right:0;top:0;width:8px;height:8px;background:linear-gradient(${wash}, ${wash}), var(--shade-band)`;
    el.append(probe);
  }, hue);
  // One pixel of an element's own screenshot, which waits for the element to stand still, so its
  // box and the shot can't disagree (issue 503).
  const pixel = async (of: Locator, x: number, y: number) => {
    const png = await of.screenshot({ scale: "css" });
    return page.evaluate(
      async ({ data, x, y }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no 2d canvas");
        context.drawImage(image, 0, 0);
        return [...context.getImageData(x, y, 1, 1).data.slice(0, 3)];
      },
      { data: png.toString("base64"), x, y },
    );
  };
  const probe = page.locator("#wash-probe");
  const shown = await pixel(header(sheet), 12, 1);
  const expected = await pixel(probe, 4, 4);
  await probe.evaluate((el) => el.remove());
  return { shown, expected };
}

const near = (one: number[], other: number[]) =>
  one.every((channel, index) => Math.abs(channel - (other[index] ?? 0)) <= 3);

for (const scheme of ["light", "dark"] as const) {
  for (const which of ["Wayfinder", "Idea queue"] as const) {
    test(`in ${scheme}, an Idea ${which === "Wayfinder" ? "on the Wayfinder Flow" : "in the Idea queue"} opens in its colour, and its header reads at 4.5:1`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const { wayfinder } = await workspace(page);
      const sheet = await openSheet(page, which);
      await page.waitForTimeout(1200);
      const hue =
        which === "Wayfinder" ? `var(--flow-${wayfinder.color})` : "var(--decor-blue)";
      const { shown, expected } = await washAgainst(page, sheet, hue);
      expect(near(shown, expected), `top of the header ${shown} vs ${expected}`).toBe(
        true,
      );
      // The wash is there: the top isn't the plain sheet.
      const plain = await sheet.evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(`rgb(${shown.join(", ")})`).not.toBe(plain);

      for (const text of [
        header(sheet).locator('[data-slot="sheet-title"]'),
        header(sheet).locator('[data-slot="sheet-description"]'),
      ]) {
        const { ratio, worst } = await backdropContrast(text);
        expect(ratio, `${await text.textContent()} over ${worst}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
      // The title takes the Heading tracking (design language 1.2).
      const title = header(sheet).locator('[data-slot="sheet-title"]');
      const { spacing, size } = await title.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          spacing: Number.parseFloat(style.letterSpacing),
          size: Number.parseFloat(style.fontSize),
        };
      });
      expect(spacing).toBeCloseTo(-0.01 * size, 2);
    });
  }
}

test("the sections rise in after the sheet has slid up, 40 ms apart, in place within a second of the sheet's first frame", async ({
  page,
}) => {
  await workspace(page);
  // Tappable from the first frame: the moment the sheet has slid up, before the Title field
  // has risen in, what is under its box is the field. Watched from before the tap, so a slow
  // runner that draws the sheet late still reads that moment, not one after the rise (issue 762).
  await page.evaluate(() => {
    const w = window as unknown as {
      __early?: Promise<{ hit: boolean; opacity: number }>;
    };
    w.__early = new Promise((done) => {
      // Once it has slid up: the sheet says so (issue 683), where WebKit can list no slide yet.
      const watch = new MutationObserver(() => {
        const sheet = document.querySelector('[data-slot="drawer-popup"][data-rested]');
        const field = sheet?.querySelector<HTMLElement>("#idea-title");
        if (!field) return;
        watch.disconnect();
        const box = field.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        );
        const section = field.closest(".decor-rise");
        done({
          hit: hit !== null && field.contains(hit),
          opacity: section ? Number(getComputedStyle(section).opacity) : 1,
        });
      });
      watch.observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ["data-rested"],
      });
    });
  });
  await openSheet(page, "Idea queue");
  const early = await page.evaluate<{ hit: boolean; opacity: number }>("window.__early");
  expect(early.hit).toBe(true);
  expect(early.opacity).toBeLessThan(1);
  await page.waitForTimeout(1200);
  const all = (await rises(page)).filter((each) => each.name === "decor-rise");
  expect(all.length).toBeGreaterThanOrEqual(4);
  const delays = [...new Set(all.map((each) => Math.round(each.delay)))].sort(
    (a, b) => a - b,
  );
  // Each after the sheet's open (300 ms), then 40 ms a step in the sheet's order, six steps at
  // most, over the sections there (ticket 454): an Idea in the Idea queue has no Session row,
  // Tickets or History, so its On GitHub (its Issue, ticket 256), Moves, fields, Add decision,
  // "open a Session" and foot rise one step apart.
  expect(delays).toEqual([300, 340, 380, 420, 460, 500]);
  // In place within the open and 700 ms, counted from the sheet's first frame: how soon that
  // frame comes after a tap follows the machine's load headless, and is the open's, not this.
  const opened = await openedAt(page);
  expect(opened).toBeGreaterThan(0);
  for (const each of all) expect(each.endsAt - opened).toBeLessThanOrEqual(300 + 700);
  // Each rise ran to its end: none was cut short, which would be a jump.
  expect(await page.evaluate<string[]>("window.__cut")).toEqual([]);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("the sheet's top edge only slides up, then holds still while the sections rise", async ({
  page,
}) => {
  await workspace(page);
  await page.evaluate(() => {
    const w = window as unknown as {
      __tops: { top: number; sheet: number; at: number; how?: string }[];
      __topsDone: boolean;
    };
    w.__tops = [];
    w.__topsDone = false;
    // Which sheet element each sample read, so a sample from a new one (a sheet drawn again,
    // or another) shows in a failure (issue 540).
    const sheets: Element[] = [];
    // What set the sheet's place, written only when it changes, so a frame that drops shows
    // whether the sheet's transform, its open state or its height moved it (issue 683).
    let how = "";
    // 1.5 s from the sheet's first frame, however long the tap takes to draw it: on a busy
    // iPhone run a window started before the tap held as few as five frames of the sheet.
    let until: number | undefined;
    const frame = () => {
      const sheet = document.querySelector('[data-slot="drawer-popup"]');
      if (sheet) {
        until ??= performance.now() + 1500;
        if (!sheets.includes(sheet)) sheets.push(sheet);
        const style = getComputedStyle(sheet);
        const now = [
          style.transform,
          style.transitionProperty,
          Math.round(sheet.getBoundingClientRect().height),
          // Base UI's own variables on the sheet, should a frame drop again (issue 715).
          sheet.getAttribute("style") ?? "",
          ...[
            "data-starting-style",
            "data-ending-style",
            "data-swiping",
            "data-rested",
          ].filter((name) => sheet.hasAttribute(name)),
        ].join(" ");
        w.__tops.push({
          top: sheet.getBoundingClientRect().top,
          sheet: sheets.indexOf(sheet),
          at: Math.round(performance.now()),
          ...(now === how ? {} : { how: now }),
        });
        how = now;
      }
      if (until === undefined || performance.now() < until) requestAnimationFrame(frame);
      else w.__topsDone = true;
    };
    requestAnimationFrame(frame);
  });
  const shift = await shiftDuring(
    page,
    async () => {
      await openSheet(page, "Idea queue");
    },
    1500,
  );
  expect(shift).toBeLessThan(0.001);
  await page.waitForFunction("window.__topsDone");
  const samples =
    await page.evaluate<{ top: number; sheet: number; at: number; how?: string }[]>(
      "window.__tops",
    );
  const tops = samples.map((sample) => sample.top);
  expect(tops.length).toBeGreaterThan(10);
  const rest = tops[tops.length - 1] ?? 0;
  // Every sample, so a failure says what the sheet did: top px, the sheet read, and when.
  const seen = samples
    .map(
      (sample) =>
        `${Math.round(sample.top)}#${sample.sheet}@${sample.at}${sample.how ? ` [${sample.how}]` : ""}`,
    )
    .join(" ");
  // It only ever moves up, never past where it rests, and once there it stays.
  const arrived = tops.findIndex((top) => Math.abs(top - rest) <= 0.5);
  const wrong = tops.flatMap((top, at) => {
    const before = tops[at - 1];
    // After a frame the browser was too busy to draw (a gap of more than three frames), WebKit
    // can read the slide a few pixels behind where it last drew it, though nothing moved it back:
    // only a loaded runner shows it, never an idle phone. A real drop is the sheet's height.
    const stalled = (samples[at]?.at ?? 0) - (samples[at - 1]?.at ?? 0) > 50;
    if (before !== undefined && top > before + (stalled ? 8 : 0.5))
      return [`down at ${at}`];
    if (top < rest - 0.5) return [`past its rest at ${at}`];
    if (at > arrived && Math.abs(top - rest) > 0.5) return [`left its rest at ${at}`];
    return [];
  });
  expect(wrong, seen).toEqual([]);
  expect(new Set(samples.map((sample) => sample.sheet)), seen).toEqual(new Set([0]));
  // The sections rose after it arrived, and they only rose.
  expect((await rises(page)).some((each) => each.name === "decor-rise")).toBe(true);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

/**
 * Opens the Idea queue's sheet and checks that it keeps its layer and its slide's transform
 * until it has arrived, then rests with neither (issue 540).
 */
async function slidesThenRests(page: Page) {
  await workspace(page);
  await page.evaluate(() => {
    const w = window as unknown as {
      __frames: string[];
      __framesDone: boolean;
      __arrivedAt?: number;
    };
    w.__frames = [];
    w.__framesDone = false;
    // How many frames were drawn when the slide reached its end, however few the runner drew
    // on the way (issue 710).
    document.addEventListener(
      "transitionend",
      (event) => {
        const sheet = (event.target as Element).closest?.('[data-slot="drawer-popup"]');
        if (event.propertyName === "transform" && sheet === event.target)
          w.__arrivedAt ??= w.__frames.length;
      },
      true,
    );
    let until: number | undefined;
    const frame = () => {
      const sheet = document.querySelector<HTMLElement>('[data-slot="drawer-popup"]');
      if (sheet) {
        until ??= performance.now() + 1200;
        const style = getComputedStyle(sheet);
        const sliding = sheet
          .getAnimations()
          .some(
            (each) =>
              (each as CSSTransition).transitionProperty === "transform" &&
              each.playState === "running",
          );
        w.__frames.push(
          `${sliding ? "sliding" : "still"}|${style.willChange}|${style.transform}`,
        );
      }
      if (until === undefined || performance.now() < until) requestAnimationFrame(frame);
      else w.__framesDone = true;
    };
    requestAnimationFrame(frame);
  });
  await openSheet(page, "Idea queue");
  await page.waitForFunction("window.__framesDone");
  const frames = await page.evaluate<string[]>("window.__frames");
  const arrivedAt = await page.evaluate<number | undefined>("window.__arrivedAt");
  // It slid, to its end: a slide cut short or skipped sends no transform's transitionend.
  expect(arrivedAt, frames.join("\n")).toBeGreaterThan(0);
  // Every frame drawn before it arrived, which a busy runner can make as few as one, is a slide
  // frame: it stays on a layer of its own and moves between two translations. A slide toward
  // `none`, its layer dropped mid-way, is where WebKit drew one frame far below.
  for (const each of frames.slice(0, arrivedAt)) {
    const [, willChange, transform] = each.split("|");
    expect(willChange, frames.join("\n")).toBe("transform");
    expect(transform, frames.join("\n")).not.toBe("none");
  }
  // At rest it carries neither, so WebKit's clip through a transform can't cut its edge.
  expect(frames.at(-1), frames.join("\n")).toBe("still|auto|none");
}

test("the sheet keeps its layer and its slide's transform until it has arrived, then rests with neither (issue 540)", async ({
  page,
}) => {
  await slidesThenRests(page);
});

test("the sheet rests only once it has arrived, though the browser lists its slide late (issue 683)", async ({
  page,
}) => {
  // WebKit on a busy phone can list no running slide in the frames just after the sheet appears,
  // so a check of its animations then finds nothing to wait for. Played here in Chromium: the
  // sheet's first 100 ms list none.
  await page.addInitScript(() => {
    const list = Element.prototype.getAnimations;
    const born = new WeakMap<Element, number>();
    Element.prototype.getAnimations = function (options) {
      if (this.getAttribute("data-slot") === "drawer-popup") {
        if (!born.has(this)) born.set(this, performance.now());
        if (performance.now() - (born.get(this) ?? 0) < 100) return [];
      }
      return list.call(this, options);
    };
  });
  await slidesThenRests(page);
});

test("the sheet keeps its slide until it has arrived, though the runner draws few frames (issue 710)", async ({
  page,
}) => {
  // A busy runner can draw only one or two frames of the 300 ms slide. Played here in Chromium:
  // each frame comes about 150 ms after it is asked for.
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => ask(callback), 150);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await slidesThenRests(page);
});

test("a refresh from the Host while the sheet is open starts no animation", async ({
  page,
}) => {
  const { ws } = await workspace(page);
  await openSheet(page, "Wayfinder");
  await page.waitForTimeout(1200);
  const risesBefore = (await rises(page)).length;
  expect(risesBefore).toBeGreaterThan(0);
  const movesBefore = (await sheetMoved(page)).length;
  const shift = await shiftDuring(page, async () => {
    // Another Device adds an Idea: the Host sends new state, and the sheet draws again.
    await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: "Offline mode" });
    // The page behind the sheet is hidden from the accessibility tree while it is open.
    await expect(page.getByText("Offline mode", { exact: true })).toBeAttached();
  });
  expect(shift).toBeLessThan(0.001);
  expect((await rises(page)).length).toBe(risesBefore);
  // The board behind may glide its new chip in (ticket 188); the sheet stays still.
  expect((await sheetMoved(page)).slice(movesBefore)).toEqual([]);
});

test("back from Recover, the sections don't rise again", async ({ page }) => {
  await workspace(page);
  // Recover shows once the Idea has had a Session (ticket 257): the Wayfinder Idea's.
  const sheet = await openSheet(page, "Wayfinder");
  await page.waitForTimeout(1200);
  const before = (await rises(page)).length;
  expect(before).toBeGreaterThan(0);
  await sheet.getByRole("button", { name: "Recover" }).click();
  // Recover takes the sheet's place, with its own title.
  await page.getByRole("button", { name: "Back to the Idea" }).click();
  await expect(sheet.getByRole("button", { name: "Recover" })).toBeVisible();
  await page.waitForTimeout(600);
  expect((await rises(page)).length).toBe(before);
});

test("under reduced motion the sheet fades in and its sections with it, at close", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await workspace(page);
  await openSheet(page, "Idea queue");
  await page.waitForTimeout(800);
  const all = await rises(page);
  expect(all.length).toBeGreaterThan(0);
  for (const each of all)
    expect(each).toEqual(
      expect.objectContaining({ name: "motion-fade-in", delay: 0, duration: 200 }),
    );
  const moved = await recorded(page);
  for (const each of moved.filter((m) => m.kind !== "transition"))
    expect({ on: each.on, properties: each.properties }).toEqual({
      on: each.on,
      properties: ["opacity"],
    });
  expect(moved.filter((each) => each.durationMs === 0)).toEqual([]);
});

test("opening the sheet blocks no frame for long", async ({ page }) => {
  await workspace(page);
  const blocked = await longestBlockDuring(page, async () => {
    await openSheet(page, "Idea queue");
    await page.waitForTimeout(1000);
  });
  expect(blocked).toBeLessThan(100);
});
