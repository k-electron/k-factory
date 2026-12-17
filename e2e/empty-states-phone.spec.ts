import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  runningLoops,
  shiftDuring,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 248 (spec 238, ADR 0046): the two empty states that open a place get an illustration,
 * a Display title and their words: Home's first run ("No Workspaces yet", a folder becoming a
 * Metro line) and a new Workspace's Pipeline ("No Ideas yet", an empty line waiting for a chip,
 * beside the Idea queue's add form). Each picture draws in once and says nothing the words don't;
 * the first Workspace or Idea takes its place with a fade, shifting nothing. Phone first,
 * Chromium only (design language 1.2, 3.3 and 3.12).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  await context.addInitScript(keepPictureEntrances);
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with no Ideas on the harness's project folder; its page's address. */
async function newWorkspace(): Promise<{ id: string; url: string }> {
  const id = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  return { id, url: `${h.base}/w/${id}` };
}

const emptyState = (within: Page | Locator) => within.locator('[data-slot="empty"]');
const pictureOf = (empty: Locator) => empty.locator('[data-slot="empty-picture"]');

/** The entrances running on an empty state's picture now: name, delay and when each ends. */
const entrances = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) =>
        (animation.effect as KeyframeEffect).target?.matches(
          '[data-slot="empty-picture"], [data-slot="empty-picture"] *',
        ),
      )
      .map((animation) => {
        const timing = animation.effect?.getComputedTiming();
        return {
          name: (animation as CSSAnimation).animationName,
          delay: Number(timing?.delay),
          duration: Number(timing?.duration),
          endTime: Number(timing?.endTime),
          iterations: Number(timing?.iterations),
          playState: animation.playState,
        };
      }),
  );

declare global {
  interface Window {
    __pictureEntrances: { name: string; delay: number; duration: number }[];
    __cssAnimationOf: (
      el: Element,
      name: string,
    ) => { delay: number; endTime: number; duration: number } | undefined;
  }
}

/**
 * Keeps each entrance on an empty state's picture as it starts, so a read after it ends still
 * has it: a loaded runner can show the picture only once its 200 ms fades have ended, and WebKit
 * then no longer lists them (#798). The motion recorder, set up first, reads each one.
 */
function keepPictureEntrances(): void {
  window.__pictureEntrances = [];
  addEventListener(
    "animationstart",
    (event) => {
      const target = event.target as Element;
      if (!target.closest('[data-slot="empty-picture"]')) return;
      // Read from the style sheets once the fade has ended, as WebKit can tell of it (issue 520).
      const animation = window.__cssAnimationOf(target, event.animationName);
      if (!animation) return;
      const { delay, duration } = animation;
      window.__pictureEntrances.push({ name: event.animationName, delay, duration });
    },
    true,
  );
}

/** The entrances that started on an empty state's picture since the page loaded. */
const startedEntrances = (page: Page) => page.evaluate(() => window.__pictureEntrances);

/**
 * Waits until every entrance on an empty state's picture has finished or been cancelled, however
 * late the engine started it: WebKit can start a CSS animation a few frames after Chromium does,
 * so a fixed wait can catch it still running (ticket 391).
 */
const drawn = (page: Page) =>
  page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) =>
          (animation.effect as KeyframeEffect).target?.matches(
            '[data-slot="empty-picture"], [data-slot="empty-picture"] *',
          ),
        )
        // A cancelled entrance rejects its `finished`; it no longer runs either, and the check
        // after this one still sees any entrance that started again.
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });

/** The style of an empty state's title, as the Display style sets it (design language 1.2). */
const typeOf = (title: Locator) =>
  title.evaluate((el) => {
    const style = getComputedStyle(el);
    return { size: style.fontSize, weight: style.fontWeight };
  });

/**
 * The worst contrast of each line of the picture that carries a shape against what is drawn
 * behind it: the shapes are hidden, the box of each is screenshot, and its worst pixel is
 * compared with the colour the shape is drawn in.
 */
async function shapeContrast(
  picture: Locator,
): Promise<{ shape: string; ratio: number }[]> {
  const page = picture.page();
  await picture.scrollIntoViewIfNeeded();
  const shapes = await picture.evaluate((svg) =>
    [...svg.querySelectorAll("[data-shape]")].map((shape, index) => {
      shape.setAttribute("data-shape-probe", String(index));
      const style = getComputedStyle(shape);
      const ink =
        style.stroke && style.stroke !== "none"
          ? style.stroke === "currentcolor"
            ? style.color
            : style.stroke
          : style.fill;
      const { x, y, width, height } = shape.getBoundingClientRect();
      // A box at least 2 px each way, so a hairline's own row is in it.
      return {
        shape: shape.getAttribute("data-shape") ?? "",
        ink,
        clip: {
          x: x - 1,
          y: y - 1,
          width: Math.max(width, 1) + 2,
          height: Math.max(height, 1) + 2,
        },
      };
    }),
  );
  expect(shapes.length).toBeGreaterThan(0);
  await picture.evaluate((svg) => {
    for (const shape of svg.querySelectorAll<SVGElement>("[data-shape]"))
      shape.style.visibility = "hidden";
  });
  const results: { shape: string; ratio: number }[] = [];
  for (const { shape, ink, clip } of shapes) {
    const png = (await page.screenshot({ clip })).toString("base64");
    const ratio = await page.evaluate(
      async ({ png, ink }) => {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("no 2d canvas");
        canvas.width = canvas.height = 1;
        context.fillStyle = ink;
        context.fillRect(0, 0, 1, 1);
        const [ir = 0, ig = 0, ib = 0] = context.getImageData(0, 0, 1, 1).data;
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        canvas.width = image.width;
        canvas.height = image.height;
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, image.width, image.height).data;
        const linear = (c: number) => {
          const s = c / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        const luminance = (r: number, g: number, b: number) =>
          0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
        const lit = luminance(ir, ig, ib);
        let worst = Number.POSITIVE_INFINITY;
        for (let at = 0; at < pixels.length; at += 4) {
          const back = luminance(
            pixels[at] ?? 0,
            pixels[at + 1] ?? 0,
            pixels[at + 2] ?? 0,
          );
          worst = Math.min(
            worst,
            (Math.max(lit, back) + 0.05) / (Math.min(lit, back) + 0.05),
          );
        }
        return worst;
      },
      { png, ink },
    );
    results.push({ shape, ratio });
  }
  await picture.evaluate((svg) => {
    for (const shape of svg.querySelectorAll<SVGElement>("[data-shape]"))
      shape.style.visibility = "";
  });
  return results;
}

/** The contrast of a filled control's words with its own fill, as the browser computes both. */
const ownContrast = (control: Locator) =>
  control.evaluate((el) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no 2d canvas");
    const luminance = (colour: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
      const linear = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const style = getComputedStyle(el);
    const [hi, lo] = [luminance(style.color), luminance(style.backgroundColor)].sort(
      (a, b) => b - a,
    );
    return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
  });

/** Every line of an empty state's words reads at 4.5:1, and its picture's shapes at 3:1. */
async function expectReadable(empty: Locator, lines: Locator[]) {
  for (const line of lines) {
    const { ratio, text, worst } = await backdropContrast(line);
    expect(
      ratio,
      `${await line.textContent()}: ${text} over ${worst}`,
    ).toBeGreaterThanOrEqual(4.5);
  }
  for (const { shape, ratio } of await shapeContrast(pictureOf(empty)))
    expect(ratio, `the picture's ${shape}`).toBeGreaterThanOrEqual(3);
}

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, Home's first run shows its picture, a Display title and New Workspace, all readable`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(h.base);
    const empty = emptyState(page);
    await expect(empty).toBeVisible();
    const picture = pictureOf(empty);
    await expect(picture).toBeVisible();
    // A picture only: the words say it all.
    await expect(picture).toHaveAttribute("aria-hidden", "true");
    const title = empty.getByText("No Workspaces yet", { exact: true });
    await expect(title).toBeVisible();
    expect(await typeOf(title)).toEqual({ size: "24px", weight: "600" });
    const description = empty.getByText(
      "Point a Workspace at a project folder, then drop Ideas into its Idea queue.",
    );
    await expect(description).toBeVisible();
    const button = empty.getByRole("button", { name: "New Workspace" });
    await expect(button).toBeVisible();
    await page.waitForTimeout(900);
    await expectReadable(empty, [title, description]);
    // The button's words sit on its own fill, not on the wash: its corners are the page's.
    expect(await ownContrast(button)).toBeGreaterThanOrEqual(4.5);
  });

  test(`in ${scheme}, a new Workspace's Pipeline shows its picture and words above the add form, all readable`, async ({
    page,
  }) => {
    const { url } = await newWorkspace();
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(url);
    const queue = page.getByRole("region", { name: "Idea queue", exact: true });
    const empty = emptyState(queue);
    await expect(empty).toBeVisible();
    await expect(queue.getByRole("textbox", { name: "New Idea" })).toBeVisible();
    const picture = pictureOf(empty);
    await expect(picture).toBeVisible();
    await expect(picture).toHaveAttribute("aria-hidden", "true");
    const title = empty.getByText("No Ideas yet", { exact: true });
    expect(await typeOf(title)).toEqual({ size: "24px", weight: "600" });
    const line = empty.getByText("Drop an Idea in the queue to start its Flow.", {
      exact: true,
    });
    await expect(line).toBeVisible();
    // The add form under it is the one action: the empty state offers no second one.
    await expect(empty.getByRole("button")).toHaveCount(0);
    // It sits above the add form, where the first chip will go (#259).
    const form = await queue.getByRole("textbox", { name: "New Idea" }).boundingBox();
    const box = await empty.boundingBox();
    if (!form || !box) throw new Error("nothing drawn");
    expect(box.y + box.height).toBeLessThanOrEqual(form.y);
    await page.waitForTimeout(900);
    await expectReadable(empty, [title, line]);
  });
}

for (const [place, open] of [
  ["Home's first run", async (page: Page) => page.goto(h.base)],
  ["A new Workspace", async (page: Page) => page.goto((await newWorkspace()).url)],
] as const) {
  test(`${place}: its picture draws in once, in place within 700 ms, and never loops`, async ({
    page,
  }) => {
    await open(page);
    await expect(pictureOf(emptyState(page))).toBeVisible();
    const drawing = await entrances(page);
    expect(drawing.length).toBeGreaterThan(1);
    for (const each of drawing) {
      expect(["decor-rise", "decor-grow-x"]).toContain(each.name);
      expect(each.iterations).toBe(1);
      expect(each.endTime).toBeLessThanOrEqual(700);
    }
    // It draws in a step at a time.
    expect(new Set(drawing.map((each) => each.delay)).size).toBeGreaterThan(1);
    // Once drawn, nothing on it runs again. A finished entrance that holds its last frame is
    // still listed by WebKit, so only one that is still playing counts.
    // As WebKit did once on GitHub's runner: an entrance is cancelled while it is awaited.
    await page.evaluate(() => {
      setTimeout(
        () =>
          document
            .getAnimations()
            .find(
              (animation) =>
                animation.playState === "running" &&
                (animation.effect as KeyframeEffect).target?.closest(
                  '[data-slot="empty-picture"]',
                ),
            )
            ?.cancel(),
        50,
      );
    });
    await drawn(page);
    expect(
      (await entrances(page)).filter((each) => each.playState !== "finished"),
    ).toEqual([]);
    expect(
      (await runningLoops(page)).filter((loop) => loop.on.startsWith("empty")),
    ).toEqual([]);
    expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  });

  test(`${place}: under reduced motion its picture only fades in, together, at close`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await expect(pictureOf(emptyState(page))).toBeVisible();
    // A loaded runner can show the picture only once its 200 ms fades have ended (#798).
    await page.waitForTimeout(400);
    const fades = await startedEntrances(page);
    expect(fades.length).toBeGreaterThan(1);
    for (const fade of fades)
      expect(fade).toEqual(
        expect.objectContaining({ name: "motion-fade-in", delay: 0, duration: 200 }),
      );
    const moved = (await recorded(page)).filter((each) => each.on.startsWith("empty"));
    expect(moved.length).toBeGreaterThan(0);
    for (const each of moved) expect(each.properties).toEqual(["opacity"]);
    expect((await recorded(page)).filter((each) => each.durationMs === 0)).toEqual([]);
  });
}

test("the first Idea takes the empty state's place: it fades, the chip comes in, nothing shifts", async ({
  page,
}) => {
  const { url } = await newWorkspace();
  await page.goto(url);
  const queue = page.getByRole("region", { name: "Idea queue", exact: true });
  await expect(emptyState(queue)).toBeVisible();
  await page.waitForTimeout(900);
  const before = (await recorded(page)).length;
  const blocked = await longestBlockDuring(page, async () => {
    const shift = await shiftDuring(page, async () => {
      await queue.getByRole("textbox", { name: "New Idea" }).fill("Dark mode");
      await queue.getByRole("button", { name: "Add Idea" }).click();
      await expect(queue.getByRole("button", { name: "Dark mode" })).toBeVisible();
    });
    expect(shift).toBeLessThan(0.001);
  });
  expect(blocked).toBeLessThan(100);
  await expect(emptyState(page)).toHaveCount(0);
  const after = (await recorded(page)).slice(before);
  // The empty state fades where it was, and the chip fades in.
  expect(after).toContainEqual(
    expect.objectContaining({ on: "empty", properties: ["opacity"] }),
  );
  expect(after).toContainEqual(
    expect.objectContaining({ on: "Dark mode", properties: ["opacity"] }),
  );
  expect(outsideTheRule(after.filter((each) => each.kind !== "transition"))).toEqual([]);
  // Once it has gone, it doesn't come back with the next Idea.
  await h.api("POST", `/api/workspaces/${url.split("/").pop()}/ideas`, {
    title: "Search",
  });
  await expect(queue.getByRole("button", { name: "Search" })).toBeVisible();
  await expect(emptyState(page)).toHaveCount(0);
});

test("the first Workspace takes Home's empty state's place with a fade, shifting nothing", async ({
  page,
}) => {
  await page.goto(h.base);
  await expect(emptyState(page)).toBeVisible();
  await page.waitForTimeout(900);
  const before = (await recorded(page)).length;
  const shift = await shiftDuring(page, async () => {
    // Added from another Device: Home stays, and its first card takes the empty state's place.
    await newWorkspace();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  });
  expect(shift).toBeLessThan(0.001);
  await expect(emptyState(page)).toHaveCount(0);
  const after = (await recorded(page)).slice(before);
  expect(after).toContainEqual(
    expect.objectContaining({ on: "empty", properties: ["opacity"] }),
  );
  expect(outsideTheRule(after)).toEqual([]);
});
