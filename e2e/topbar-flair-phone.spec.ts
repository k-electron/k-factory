import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast, computedColour } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  runningLoops,
  setPageHidden,
  shiftDuring,
} from "./motion.ts";
import { openGrillSession, startWork, untilGrillPromptShows } from "./session.ts";

/**
 * Ticket 244 (spec 238, ADR 0046): every TopBar's lower edge is a gradient hairline, from the
 * border colour through a Decor tint and back, and on a running Session's page a light in the
 * Live colour travels along it, the way Figma shows someone at work. The light fades out when
 * the Session waits, finishes, exits or stops and comes back when it runs; it rests while the
 * page is hidden and doesn't run under reduced motion. Nothing moves the TopBar or the terminal.
 * Phone first, Chromium only (design language 1.6, 3.1 and 3.12).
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

const topBar = (page: Page) => page.locator("header").first();
const placeName = (page: Page) => topBar(page).getByRole("heading", { level: 1 });

/** The travelling lights that play now. */
const lights = async (page: Page) =>
  (await runningLoops(page)).filter((loop) => loop.name === "decor-travel");

/** How far apart two `rgb(…)` colours are, channel by channel. */
function distance(a: number[], b: number[]): number {
  return Math.max(...a.map((channel, i) => Math.abs(channel - (b[i] ?? 0))));
}
const channels = (rgb: string) => (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);

/**
 * The TopBar's lowest row of pixels, as the Owner sees it, read at its two ends and its middle.
 * The notice slot and the Host notice float under it and never over that row.
 */
async function lowerEdge(page: Page) {
  const box = await topBar(page).boundingBox();
  if (!box) throw new Error("no TopBar");
  const shot = await page.screenshot({
    clip: { x: box.x, y: box.y + box.height - 1, width: box.width, height: 1 },
  });
  return page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no 2d canvas");
    context.drawImage(image, 0, 0);
    // The middle device pixel of the CSS pixel's rows, clear of its neighbours' blend.
    const row = Math.floor(image.height / 2);
    const at = (x: number) => [...context.getImageData(x, row, 1, 1).data.slice(0, 3)];
    return {
      start: at(8),
      middle: at(Math.floor(image.width / 2)),
      end: at(image.width - 9),
    };
  }, shot.toString("base64"));
}

/** The test's Workspace: one to a folder, so made once and shared by its Sessions. */
async function workspace(): Promise<string> {
  const existing = (await h.state()).workspaces[0];
  if (existing) return existing.id;
  return (await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project }))
    .body.id;
}

/**
 * A Session of the fake Claude Code at Grill for a new Idea on the Workspace, Working on a turn
 * (#354) and ready for keys.
 */
async function runningSession(title = "Alpha") {
  const ws = await workspace();
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill");
  if (!grill) throw new Error("the Grill Flow is missing");
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, { title })
  ).body.id;
  const moved = await h.api<{ sessionId: string | null }>(
    "POST",
    `/api/ideas/${idea}/moves`,
    {
      flowId: grill.id,
    },
  );
  if (!moved.body.sessionId) throw new Error(`${title} opened no Session`);
  await untilGrillPromptShows(h, moved.body.sessionId);
  await startWork(h, moved.body.sessionId);
  return { ws, idea, session: moved.body.sessionId };
}

const attentionOf = (sessionId: string) => async () =>
  (await h.state()).sessions.find((session) => session.id === sessionId)?.attention;

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, every page's TopBar ends in a gradient hairline and its title reads`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    const { ws, session } = await runningSession();
    // A stopped Session's page: its hairline alone, with no light travelling over it.
    await h.api("DELETE", `/api/sessions/${session}`);
    for (const [name, path] of [
      ["Home", "/"],
      ["Workspace", `/w/${ws}`],
      ["Settings", "/settings"],
      ["Session", `/s/${session}`],
    ] as const) {
      await page.goto(`${h.base}${path}`);
      await expect(placeName(page)).toBeVisible();
      await page.waitForTimeout(700);
      const border = channels(await computedColour(page, "var(--border)"));
      const edge = await lowerEdge(page);
      // At its ends it is the border colour, so the bar's edge reads as it did against the page.
      expect(distance(edge.start, border), `${name}'s left end`).toBeLessThanOrEqual(6);
      expect(distance(edge.end, border), `${name}'s right end`).toBeLessThanOrEqual(6);
      // Through its middle it takes a Decor tint.
      expect(distance(edge.middle, border), `${name}'s middle`).toBeGreaterThan(20);
      // The place name reads over the bar, and is set as a Title, a touch tighter.
      expect((await backdropContrast(placeName(page))).ratio).toBeGreaterThanOrEqual(4.5);
      const tracking = await placeName(page).evaluate((el) => {
        const style = getComputedStyle(el);
        return Number.parseFloat(style.letterSpacing) / Number.parseFloat(style.fontSize);
      });
      expect(tracking, `${name}'s title tracking`).toBeCloseTo(-0.01, 3);
      await testInfo.attach(`${name}, ${scheme}`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    }
  });
}

test("a Working Session's light travels, fades out while it waits and comes back as it works, and the terminal keeps its size", async ({
  page,
}, testInfo) => {
  const sessionId = await openGrillSession(h, page);
  await startWork(h, sessionId);
  await expect.poll(() => lights(page)).toHaveLength(1);
  const pane = await h.paneSize(sessionId);
  const bar = await topBar(page).boundingBox();
  await testInfo.attach("running", {
    body: await page.screenshot(),
    contentType: "image/png",
  });

  const waits = await shiftDuring(page, async () => {
    await h.send(sessionId, "/ask");
    await expect.poll(attentionOf(sessionId)).toBe("waiting");
    await expect.poll(() => lights(page)).toEqual([]);
  });
  expect(waits).toBeLessThan(0.001);
  // It faded out rather than cut.
  const faded = (await recorded(page)).filter(
    (each) =>
      each.kind === "transition" &&
      each.on === "topbar-light" &&
      each.properties.includes("opacity"),
  );
  expect(faded.length).toBeGreaterThan(0);
  expect(faded.every((each) => each.durationMs > 0)).toBe(true);
  await testInfo.attach("waiting", {
    body: await page.screenshot(),
    contentType: "image/png",
  });

  const runs = await shiftDuring(page, async () => {
    await page.locator(".xterm-helper-textarea").press("n");
    await expect.poll(attentionOf(sessionId)).toBeNull();
    await expect.poll(() => lights(page)).toHaveLength(1);
  });
  expect(runs).toBeLessThan(0.001);

  // The bar and the Session stay the size they were through it all.
  expect(await topBar(page).boundingBox()).toEqual(bar);
  expect(await h.paneSize(sessionId)).toEqual(pane);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("the light is gone once the Session is Finished, has exited or was stopped", async ({
  page,
}) => {
  const finished = await runningSession("Finished one");
  await page.goto(`${h.base}/s/${finished.session}`);
  await expect.poll(() => lights(page)).toHaveLength(1);
  await h.api("POST", `/api/ideas/${finished.idea}/finish`, {});
  await expect.poll(() => lights(page)).toEqual([]);

  const exited = await runningSession("Exited one");
  await page.goto(`${h.base}/s/${exited.session}`);
  await expect.poll(() => lights(page)).toHaveLength(1);
  await h.send(exited.session, "/exit");
  await expect.poll(() => lights(page)).toEqual([]);

  const stopped = await runningSession("Stopped one");
  await page.goto(`${h.base}/s/${stopped.session}`);
  await expect.poll(() => lights(page)).toHaveLength(1);
  await h.api("DELETE", `/api/sessions/${stopped.session}`);
  await expect.poll(() => lights(page)).toEqual([]);
});

test("the light rests while the page is hidden and travels again when it shows", async ({
  page,
}) => {
  const { session } = await runningSession();
  await page.goto(`${h.base}/s/${session}`);
  await expect.poll(() => lights(page)).toHaveLength(1);
  await setPageHidden(page, true);
  expect(await lights(page)).toEqual([]);
  await setPageHidden(page, false);
  await expect.poll(() => lights(page)).toHaveLength(1);
});

test("under reduced motion no light runs or shows, and the hairline stays", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { session } = await runningSession();
  await page.goto(`${h.base}/s/${session}`);
  await expect(placeName(page)).toBeVisible();
  await page.waitForTimeout(700);
  expect(await lights(page)).toEqual([]);
  await expect(page.locator('[data-slot="topbar-light"]')).toBeHidden();
  const border = channels(await computedColour(page, "var(--border)"));
  const edge = await lowerEdge(page);
  expect(distance(edge.middle, border)).toBeGreaterThan(20);
});

test("the light over a live terminal blocks no frame for long and shifts nothing", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await startWork(h, sessionId);
  await expect.poll(() => lights(page)).toHaveLength(1);
  const blocked = await longestBlockDuring(page, async () => {
    // Typing redraws the terminal under the light, and keeps the turn at work.
    const keys = page.locator(".xterm-helper-textarea");
    for (const word of ["one", "two", "three"]) {
      await keys.pressSequentially(` ${word}`);
      await expect(page.locator(".xterm-rows")).toContainText(word);
    }
    await page.waitForTimeout(1500);
  });
  expect(blocked).toBeLessThan(100);
  expect(await shiftDuring(page, () => page.waitForTimeout(1500))).toBe(0);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});
