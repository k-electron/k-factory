import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("Shift+Enter starts a new line in Claude Code's input without sending", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await page.locator(".xterm-screen").click();
  await page.keyboard.press("Control+u");
  await page.keyboard.type("one");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("two");
  await expect(page.locator(".xterm-rows")).toContainText("two");
  expect(h.launches()[0]?.input).not.toContain("one");
  await page.keyboard.press("Enter");
  await eventually(async () =>
    expect(h.launches()[0]?.input.trimEnd().endsWith("one\ntwo")).toBe(true),
  );
});
