import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 658 (#652): past the Owner's attention line (15%), a Route that continues the running
 * Session offers "Compact first", checked; the Move then sends `/compact` before it types the
 * Stage's Prompt. The stand-in's replies fill its window 8% each.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

async function reply(page: Page, sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(`got: ${line}`);
}

/**
 * A Grill Session filled by `replies` replies, and the Idea's sheet open over the board, Spec
 * picked at Grill's fork (#896), so its Button and the lines under it show.
 */
async function sheetAfter(page: Page, replies: number) {
  const sessionId = await openGrillSession(h, page);
  for (let n = 1; n <= replies; n++) await reply(page, sessionId, `reply ${n}`);
  const workspaceId = (await h.state()).workspaces[0]?.id;
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  await untilSheetRests(page);
  await sheet.getByRole("radio", { name: "Move to Spec" }).click();
  return { sessionId, sheet };
}

const compacted = () =>
  (h.launches()[0]?.input ?? "").split("\n").some((line) => line.startsWith("/compact "));

test("below the line, the Route's Continue line has no Compact first", async ({
  page,
}) => {
  const { sheet } = await sheetAfter(page, 1);
  const continuing = sheet.locator("p", {
    hasText: "Carries on: needs this conversation",
  });
  await expect(continuing).toHaveCount(1);
  await expect(sheet.getByRole("checkbox", { name: "Compact first" })).toHaveCount(0);
});

test("past the line, Compact first shows checked, and the Move compacts before the Prompt", async ({
  page,
}) => {
  const { sheet } = await sheetAfter(page, 2);
  const compact = sheet.getByRole("checkbox", { name: "Compact first" });
  await expect(compact).toBeChecked();
  await sheet.getByRole("button", { name: "Move to Spec" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await eventually(() => expect(compacted()).toBe(true));
  await expect(page.locator(".xterm-rows")).toContainText("compacted");
  await expect(page.locator(".xterm-rows")).toContainText("/to-spec");
});

test("unchecked, the Move types the Prompt with no /compact", async ({ page }) => {
  const { sheet } = await sheetAfter(page, 2);
  const compact = sheet.getByRole("checkbox", { name: "Compact first" });
  await compact.click();
  await expect(compact).not.toBeChecked();
  await sheet.getByRole("button", { name: "Move to Spec" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.locator(".xterm-rows")).toContainText("/to-spec");
  expect(compacted()).toBe(false);
});

test("Move to says a Stage that continues past the line compacts first, and does", async ({
  page,
}) => {
  const { sheet } = await sheetAfter(page, 2);
  await sheet.getByRole("combobox", { name: /^Move to/ }).click();
  const spec = page.getByRole("option", { name: /^Spec/ });
  await expect(spec).toContainText("Compacts, then continues the running Session");
  await spec.click();
  await expect(page).toHaveURL(/\/s\//);
  await eventually(() => expect(compacted()).toBe(true));
});
