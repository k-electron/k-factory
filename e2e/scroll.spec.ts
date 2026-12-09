import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { sessionWithScrollback } from "./scrollback.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("one mouse wheel step scrolls scrollback five lines, as tmux always has", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "A phone has no mouse wheel");
  const sessionId = await sessionWithScrollback(h, page);
  await page.locator(".xterm-screen").hover();

  await page.mouse.wheel(0, -100);

  await eventually(async () => expect(await h.scrollPosition(sessionId)).toBe(5));
  await pause(300);
  expect(await h.scrollPosition(sessionId)).toBe(5);
});
