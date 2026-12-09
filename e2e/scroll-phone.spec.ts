import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { finger, lineHeight, sessionWithScrollback } from "./scrollback.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("dragging down on the terminal scrolls back through Claude's scrollback", async ({
  page,
}) => {
  const sessionId = await sessionWithScrollback(h, page);
  const { top, touch } = await finger(page);
  const rows = page.locator(".xterm-rows");

  await expect
    .poll(async () => {
      await touch("touchStart", top);
      for (let step = 1; step <= 10; step++) await touch("touchMove", top + step * 40);
      await touch("touchEnd", 0);
      return (await rows.textContent())?.includes("line-003-end");
    })
    .toBe(true);
  expect(await h.scrollPosition(sessionId)).toBeGreaterThan(0);
});

test("a slow drag moves scrollback one line per line the finger travels", async ({
  page,
}) => {
  const sessionId = await sessionWithScrollback(h, page);
  const height = await lineHeight(page);
  const { top, touch } = await finger(page);

  await touch("touchStart", top);
  for (let step = 1; step <= 10; step++) {
    await touch("touchMove", top + (step * (5 * height + 2)) / 10);
    await pause(20);
  }
  // A finger that rests before lifting was placed, not flicked: no glide.
  await pause(150);
  await touch("touchEnd", 0);

  await eventually(async () => expect(await h.scrollPosition(sessionId)).toBe(5));
  await pause(500);
  expect(await h.scrollPosition(sessionId)).toBe(5);
});

test("a flick keeps scrollback moving after the finger lifts", async ({ page }) => {
  const sessionId = await sessionWithScrollback(h, page);
  const { top, touch } = await finger(page);

  // A quick 60px flick, a few lines' worth, sent without waiting so it stays quick.
  await Promise.all([
    touch("touchStart", top),
    touch("touchMove", top + 20),
    touch("touchMove", top + 40),
    touch("touchMove", top + 60),
    touch("touchEnd", 0),
  ]);

  await eventually(async () =>
    expect(await h.scrollPosition(sessionId)).toBeGreaterThanOrEqual(15),
  );
  // Then it comes to rest.
  await eventually(async () => {
    const before = await h.scrollPosition(sessionId);
    await pause(400);
    expect(await h.scrollPosition(sessionId)).toBe(before);
  });
});

test("a plain tap on the terminal opens the keyboard", async ({ page }) => {
  await sessionWithScrollback(h, page);
  const { top, touch } = await finger(page);

  await touch("touchStart", top + 200);
  await touch("touchEnd", 0);

  await expect.poll(() => keyboardUp(page)).toBe(true);
});

test("a touch that stops a glide leaves the keyboard down", async ({ page }) => {
  const sessionId = await sessionWithScrollback(h, page);
  const { top, touch } = await finger(page);
  await Promise.all([
    touch("touchStart", top),
    touch("touchMove", top + 40),
    touch("touchMove", top + 80),
    touch("touchMove", top + 120),
    touch("touchEnd", 0),
  ]);
  // Touch down while it is still gliding.
  const moving = await h.scrollPosition(sessionId);
  await eventually(async () =>
    expect(await h.scrollPosition(sessionId)).toBeGreaterThan(moving),
  );
  await touch("touchStart", top + 200);
  await touch("touchEnd", 0);
  const stopped = await h.scrollPosition(sessionId);

  await pause(400);
  expect(await keyboardUp(page)).toBe(false);
  // At most a report already on its way lands after the touch.
  expect(await h.scrollPosition(sessionId)).toBeLessThanOrEqual(stopped + 1);
});

/** Whether the terminal has focus, which is what raises the on-screen keyboard. */
function keyboardUp(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(
    `document.activeElement?.classList.contains("xterm-helper-textarea") ?? false`,
  );
}
