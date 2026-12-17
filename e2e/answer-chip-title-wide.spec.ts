import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Issue 794: on a wide screen a Waiting chip shares its row with its Answer. Where the stop is
 * too narrow for both, the Answer goes under the chip, so the title never breaks mid-word.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("on a wide screen a Waiting chip's title stays on one line beside or above its Answer", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the wide layout");
  await page.setViewportSize({ width: 1280, height: 800 });
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/ask");
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  const answer = page.getByRole("button", { name: "Answer Dark mode" });
  await expect(answer).toBeVisible();
  // One line of the title: the chip is no taller than a chip with nothing beside it.
  const height = (await chip.boundingBox())?.height ?? 0;
  expect(height).toBeLessThanOrEqual(48);
  // The Answer stays a Button's height, not stretched to a squeezed chip's.
  expect((await answer.boundingBox())?.height ?? 0).toBeLessThanOrEqual(48);
});
