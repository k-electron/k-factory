import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { sessionWithHistory } from "./scroll-history.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("one mouse wheel step scrolls History five lines, as tmux always has", async ({
  page,
}) => {
  const sessionId = await sessionWithHistory(h, page);
  await page.locator(".xterm-screen").hover();

  await page.mouse.wheel(0, -100);

  await eventually(async () => expect(await h.scrollPosition(sessionId)).toBe(5));
  await pause(300);
  expect(await h.scrollPosition(sessionId)).toBe(5);
});
