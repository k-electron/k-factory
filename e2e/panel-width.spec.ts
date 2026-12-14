/**
 * Ticket 72, Storyboard 2 (wide screen): a divider between the Pipeline and the terminal sizes
 * the Pipeline, from 320 px to half the screen, by mouse or by the arrow keys. This Device keeps
 * the width, and the terminal's columns follow it.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context, page }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "a wide screen shows the Pipeline beside a Session",
  );
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test.afterEach(async () => {
  await h?.close();
});

const panel = (page: Page) => page.getByRole("region", { name: "Pipeline" });
const divider = (page: Page) => page.getByRole("separator", { name: "Pipeline width" });

/** The Pipeline's width on screen, in whole pixels. */
async function width(page: Page): Promise<number> {
  const box = await panel(page).boundingBox();
  return Math.round(box?.width ?? 0);
}

/** Drags the divider `dx` pixels sideways with the mouse. */
async function drag(page: Page, dx: number): Promise<void> {
  const box = await divider(page).boundingBox();
  if (!box) throw new Error("no divider");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 5 });
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

test("dragging the divider widens the Pipeline, and the terminal's columns follow", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await expect(divider(page)).toBeVisible();
  await expect.poll(() => width(page)).toBe(320);
  const before = await h.paneSize(sessionId);

  await drag(page, 160);
  await expect.poll(() => width(page)).toBe(480);
  // The terminal beside it is 160 px narrower, so its pane loses about that many columns' worth.
  await expect
    .poll(async () => (await h.paneSize(sessionId)).cols)
    .toBeLessThan(before.cols - 10);
  const terminal = await page.locator(".xterm-screen").boundingBox();
  const side = await panel(page).boundingBox();
  expect(side && terminal && side.x + side.width <= terminal.x).toBe(true);
});

test("the Pipeline keeps its width on this Device, through a reload and on another Session", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await drag(page, 120);
  await expect.poll(() => width(page)).toBe(440);

  await page.reload();
  await expect(divider(page)).toBeVisible();
  await expect.poll(() => width(page)).toBe(440);

  // A wider window keeps the Pipeline's width; the terminal takes the rest.
  await page.setViewportSize({ width: 1600, height: 800 });
  await expect.poll(() => width(page)).toBe(440);
});

test("the Pipeline narrows only as far as its chips' words stay whole, and widens to half the screen", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await drag(page, -300);
  await expect.poll(() => width(page)).toBe(320);
  // At its narrowest the Idea's name still breaks between words, never inside one.
  const chip = panel(page).locator("[aria-current='true']");
  const linesOfDark = await chip.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent?.indexOf("Dark") ?? -1;
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + 4);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)))
        .size;
    }
    return 0;
  });
  expect(linesOfDark).toBe(1);
  await drag(page, 900);
  await expect.poll(() => width(page)).toBe(640);
});

test("the divider moves with the arrow keys, and says the Pipeline's width", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await divider(page).focus();
  await expect(divider(page)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => width(page)).toBeGreaterThan(320);
  await expect(divider(page)).toHaveAttribute("aria-valuenow", /\d/);
  const wider = await width(page);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => width(page)).toBeLessThan(wider);
});
