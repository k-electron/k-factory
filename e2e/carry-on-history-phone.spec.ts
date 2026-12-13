import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 405 (spec #173): Carry on from a Session's page puts the new Session's page in the old
 * one's place in history, so Back never goes to a closed Session (Storyboard 11).
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const sheet = (page: Page) => page.getByRole("dialog");
const historyLength = (page: Page) => page.evaluate(() => window.history.length);

test("Carry on from a stopped Session's page, then Up: the sheet, and Back closes it onto the board", async ({
  page,
}) => {
  const stopped = await openGrillSession(h, page);
  const before = await historyLength(page);
  await h.tmux.killServer();
  await expect(page.getByText("This Session stopped")).toBeVisible();

  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page).not.toHaveURL(new RegExp(stopped));
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  expect(await historyLength(page)).toBe(before);

  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/?]+$/);
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/w\/[^/?]+$/);
  await expect(sheet(page)).toHaveCount(0);
});
