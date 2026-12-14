import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 178 (Storyboard 3's wide screen): on a wide screen a Waiting chip's Answer opens its
 * Session in the view this Device used last, the Terminal view at first, where the dialog is.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("on a wide screen a Waiting chip's Answer opens its Session in the Device's view", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the wide layout");
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/ask");
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  await page.getByRole("button", { name: "Answer Dark mode" }).click();
  await expect(page).toHaveURL(`${h.base}/s/${sessionId}`);
  await expect(page.locator(".xterm-rows")).toBeVisible();
});
