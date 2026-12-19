import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  setPageHidden,
  shiftDuring,
  shiftSinceLoad,
} from "./motion.ts";
import { startWork, untilGrillPromptShows } from "./session.ts";
import { seedWorkspace } from "./sheet.ts";

/**
 * Ticket 242 (spec 238, ADR 0046): Idea chips answer the touch, and a running Session's dot
 * ripples, the way Figma shows collaborators present. Only a running dot ripples, every ripple
 * on screen pulses on one clock, a ripple rests while the page is hidden and never runs under
 * reduced motion, and a chip presses in under a finger without changing when a hold lifts it
 * into a drag. Phone first, Chromium only (design language 1.5, 1.6, 3.6 and 3.12).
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

interface Board {
  ws: string;
  grill: string;
  /** Opens a Session for a new Idea at Grill, Working on a turn (#354), and returns its id. */
  run: (title: string) => Promise<string>;
}

/**
 * A Workspace whose Ideas go to Grill, where each opens a Session of the fake Claude Code, at work
 * on a turn and ready for keys once `run` returns.
 */
async function workspace(): Promise<Board> {
  const ws = (await seedWorkspace(h)).id;
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill");
  if (!grill) throw new Error("the Grill Flow is missing");
  const run = async (title: string) => {
    const id = (
      await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, { title })
    ).body.id;
    const moved = await h.api<{ sessionId: string | null }>(
      "POST",
      `/api/ideas/${id}/moves`,
      { flowId: grill.id },
    );
    if (!moved.body.sessionId) throw new Error(`${title} opened no Session`);
    await untilGrillPromptShows(h, moved.body.sessionId);
    await startWork(h, moved.body.sessionId);
    return moved.body.sessionId;
  };
  return { ws, grill: grill.id, run };
}

const chip = (page: Page, title: string) =>
  page.getByRole("button", { name: title, exact: true });

/** For each ripple that plays now: the chip it is on, and where it is in its 2 s loop. */
const ripples = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          (animation as CSSAnimation).animationName === "decor-ripple" &&
          animation.playState === "running",
      )
      .map((animation) => {
        const target = (animation.effect as KeyframeEffect).target;
        return {
          chip: target?.closest("[data-idea]")?.getAttribute("aria-label") ?? "",
          at: Number(animation.currentTime) % 2000,
        };
      })
      .sort((a, b) => a.chip.localeCompare(b.chip)),
  );

/** The chips whose dot ripples now. */
const rippling = async (page: Page) => (await ripples(page)).map((each) => each.chip);

/** How far apart, in ms, the ripples on screen are in their loop. */
const spread = async (page: Page) => {
  const at = (await ripples(page)).map((each) => each.at);
  if (at.length < 2) return 0;
  const gaps = at.flatMap((a) =>
    at.map((b) => {
      const gap = Math.abs(a - b);
      return Math.min(gap, 2000 - gap);
    }),
  );
  return Math.max(...gaps);
};

/** One frame at 60 frames a second. */
const FRAME_MS = 1000 / 60;

/**
 * Alpha and Beta run; Gamma waits for the Owner, Delta rang the bell, Epsilon's Claude Code has
 * exited, Zeta's Session was stopped and Eta is Done with its Session kept (Finished).
 */
async function everyState(page: Page) {
  const board = await workspace();
  await board.run("Alpha");
  await board.run("Beta");
  const gamma = await board.run("Gamma");
  const delta = await board.run("Delta");
  const epsilon = await board.run("Epsilon");
  const zeta = await board.run("Zeta");
  await board.run("Eta");
  await h.send(gamma, "/ask");
  await h.send(delta, "/bell");
  await h.send(epsilon, "/exit");
  await h.api("DELETE", `/api/sessions/${zeta}`);
  const eta = (await h.state()).ideas.find((idea) => idea.title === "Eta");
  await h.api("POST", `/api/ideas/${eta?.id}/finish`, {});
  await page.goto(`${h.base}/w/${board.ws}`);
  await expect(chip(page, "Gamma")).toHaveAccessibleDescription(/Waiting for you/);
  await expect(chip(page, "Delta")).toHaveAccessibleDescription(/Rang the bell/);
  await expect(chip(page, "Epsilon")).not.toHaveAccessibleDescription(/Running/);
  await expect(chip(page, "Zeta")).not.toHaveAccessibleDescription(/Running/);
  const done = page
    .getByRole("tabpanel")
    .getByRole("region", { name: "Done", exact: true });
  await done.getByRole("button", { name: /Done/ }).click();
  await expect(chip(page, "Eta")).toHaveAccessibleDescription(/Finished/);
  return board;
}

/** The chip's Session dot. */
const dot = (chip: Locator) => chip.locator('[data-slot="live-dot"]');

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, only a Working Session's dot ripples, and its neighbours keep still marks`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    await everyState(page);
    await expect.poll(() => rippling(page)).toEqual(["Alpha", "Beta"]);
    // Waiting and Bell keep their icons and their dot, still (principle 18).
    await expect(dot(chip(page, "Gamma"))).toBeVisible();
    await expect(dot(chip(page, "Delta"))).toBeVisible();
    // Finished keeps its ring, still; Exited and Stopped show no dot.
    await expect(dot(chip(page, "Eta"))).toHaveAttribute("data-finished");
    await expect(dot(chip(page, "Epsilon"))).toHaveCount(0);
    await expect(dot(chip(page, "Zeta"))).toHaveCount(0);
    // Each ripple moves by transform and opacity only.
    expect(outsideTheRule(await recorded(page))).toEqual([]);
    await testInfo.attach(`every state, ${scheme}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });

  test(`in ${scheme}, a ripple's ring reads 3:1 on the chip as it starts`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const board = await workspace();
    await board.run("Alpha");
    await page.goto(`${h.base}/w/${board.ws}`);
    await expect.poll(() => rippling(page)).toEqual(["Alpha"]);
    const live = dot(chip(page, "Alpha"));
    const ring = await live.evaluate(
      (el) => getComputedStyle(el, "::after").borderTopColor,
    );
    // What is behind the ring as it starts: the dot's own box, with the dot hidden.
    await page.waitForTimeout(900);
    await live.evaluate((el) => {
      (el as HTMLElement).style.visibility = "hidden";
    });
    const box = await live.boundingBox();
    if (!box) throw new Error("no dot");
    const shot = await page.screenshot({ clip: box });
    const worst = await page.evaluate(
      async ({ png, ring }) => {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("no 2d canvas");
        canvas.width = canvas.height = 1;
        context.fillStyle = ring;
        context.fillRect(0, 0, 1, 1);
        const [rr = 0, rg = 0, rb = 0] = context.getImageData(0, 0, 1, 1).data;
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
        const ink = luminance(rr, rg, rb);
        let ratio = Number.POSITIVE_INFINITY;
        for (let at = 0; at < pixels.length; at += 4) {
          const [r = 0, g = 0, b = 0] = pixels.slice(at, at + 3);
          const back = luminance(r, g, b);
          ratio = Math.min(
            ratio,
            (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05),
          );
        }
        return ratio;
      },
      { png: shot.toString("base64"), ring },
    );
    expect(worst).toBeGreaterThanOrEqual(3);
  });
}

test("every ripple on screen pulses together, also one that starts later, and after the page was hidden", async ({
  page,
}) => {
  const board = await workspace();
  await board.run("Alpha");
  await page.goto(`${h.base}/w/${board.ws}`);
  await expect.poll(() => rippling(page)).toEqual(["Alpha"]);
  // A second Session opens while the first already ripples, part way through its loop.
  await page.waitForTimeout(700);
  await board.run("Beta");
  await expect.poll(() => rippling(page)).toEqual(["Alpha", "Beta"]);
  expect(await spread(page)).toBeLessThanOrEqual(FRAME_MS);

  await setPageHidden(page, true);
  expect(await rippling(page)).toEqual([]);
  await page.waitForTimeout(700);
  await setPageHidden(page, false);
  await expect.poll(() => rippling(page)).toEqual(["Alpha", "Beta"]);
  expect(await spread(page)).toBeLessThanOrEqual(FRAME_MS);
});

test("under reduced motion no ripple runs, and the running dot still shows", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await everyState(page);
  await page.waitForTimeout(500);
  expect(await rippling(page)).toEqual([]);
  const alpha = dot(chip(page, "Alpha"));
  await expect(alpha).toBeVisible();
  expect(await alpha.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
    "rgba(0, 0, 0, 0)",
  );
  await testInfo.attach("every state, reduced motion", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
});

test("five running chips shift nothing and block no frame for long", async ({ page }) => {
  const board = await workspace();
  for (const title of ["Alpha", "Beta", "Gamma", "Delta", "Epsilon"])
    await board.run(title);
  await page.goto(`${h.base}/w/${board.ws}`);
  await expect.poll(() => rippling(page)).toHaveLength(5);
  await page.waitForTimeout(900);
  expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
  const blocked = await longestBlockDuring(page, () => page.waitForTimeout(2200));
  expect(blocked).toBeLessThan(100);
  const steady = await shiftDuring(page, () => page.waitForTimeout(2200));
  expect(steady).toBe(0);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

/** A finger on the middle of `target`, through Chromium's touch events. */
async function finger(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("not on screen");
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = at.x, y = at.y) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  return { at, touch };
}

/** How far down a press draws `target` (ticket 849): a 1 px shift, never a scale. */
const pressed = (target: Locator) =>
  target.evaluate((el) => {
    const style = getComputedStyle(el);
    return { translate: style.translate, scale: style.scale };
  });
const DOWN = { translate: "0px 1px", scale: "none" };
const REST = { translate: "none", scale: "none" };

test(
  "a quick tap presses a chip 1 px down, then opens its Idea sheet, shifting nothing",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const board = await workspace();
    await board.run("Alpha");
    await page.goto(`${h.base}/w/${board.ws}`);
    const alpha = chip(page, "Alpha");
    await expect(alpha).toHaveAccessibleDescription(/Running/);
    await page.waitForTimeout(900);
    // A phone has no hover: a chip never lifts there.
    expect(await alpha.evaluate((el) => getComputedStyle(el).translate)).toBe("none");
    const { touch } = await finger(page, alpha);
    const shift = await shiftDuring(page, async () => {
      await touch("touchStart");
      // The press answers within the hover timing, well before a hold would lift it.
      await page.waitForTimeout(150);
      expect(await pressed(alpha)).toEqual(DOWN);
      await touch("touchEnd");
      await expect(page.getByRole("dialog")).toBeVisible();
    });
    expect(shift).toBeLessThan(0.001);
    const press = (await recorded(page)).filter(
      (each) => each.kind === "transition" && each.on === "Alpha",
    );
    expect(press.flatMap((each) => each.properties)).toContain("translate");
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  },
);

test(
  "a held chip lifts into a drag as before, and keeps its drag look while dragged",
  chromiumOnly(THROUGH_CDP),
  async ({ page }, testInfo) => {
    const board = await workspace();
    await board.run("Alpha");
    await page.goto(`${h.base}/w/${board.ws}`);
    const alpha = chip(page, "Alpha");
    await expect(alpha).not.toHaveAccessibleDescription(/Not synced yet/);
    await page.waitForTimeout(900);
    const { at, touch } = await finger(page, alpha);
    await touch("touchStart");
    // Under the 300 ms hold no drag has started yet: the chip is pressed down.
    await page.waitForTimeout(200);
    await expect(page.locator("[data-dragged-chip]")).toHaveCount(0);
    expect(await pressed(alpha)).toEqual(DOWN);
    // Past it the chip lifts, as it does today: it stays in its slot, faded, at full size.
    await expect(page.locator("[data-dragged-chip]")).toBeVisible();
    await touch("touchMove", at.x, at.y + 20);
    await expect.poll(() => pressed(alpha)).toEqual(REST);
    await expect(alpha).toHaveCSS("opacity", "0.4");
    await testInfo.attach("dragged", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await touch("touchMove", at.x, at.y);
    await touch("touchEnd", at.x, at.y);
    await expect(page.locator("[data-dragged-chip]")).toHaveCount(0);
    await expect(alpha).toHaveCSS("opacity", "1");
    await expect.poll(() => pressed(alpha)).toEqual(REST);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  },
);
