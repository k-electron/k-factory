import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { recorded, recordMotion } from "./motion.ts";
import { openGrillSession } from "./session.ts";
import { oneTransition, recordViewTransitions } from "./view-transitions.ts";

/**
 * Ticket 600 on a wide screen: Close Session from the Session's page is one Back View Transition
 * with the Idea's title shared, and the sheet from the right arrives with the board rather than
 * sliding in again over the page's own slide (design language §1.6 rule 5).
 */
let h: Harness;

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "the phone's spec has the phone's sheet");
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordViewTransitions(context);
  await recordMotion(context);
});

test.afterEach(async () => {
  await h?.close();
});

test("on a wide screen, Close Session's sheet arrives with the board, its title carried", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const before = (await recorded(page)).length;
  const seen = await oneTransition(page, async () => {
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("menuitem", { name: "Close Session" }).click();
  });

  expect(seen.move).toBe("back");
  expect(seen.old).toContain("idea-title");
  expect(seen.new).toContain("idea-title");
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await expect(sheet.getByRole("region", { name: "Session", exact: true })).toBeVisible();
  const own = (await recorded(page))
    .slice(before)
    .filter((motion) => motion.on === "sheet-content" || motion.on === "sheet-overlay");
  expect(own, "the sheet and its dim don't enter on their own").toEqual([]);
});
