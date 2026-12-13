/**
 * Ticket 438: the app's first Combobox opens from a sheet, a Base UI Drawer on a phone and a
 * Radix Sheet on a wider screen. Its list is its own layer over the sheet: Escape or a press
 * outside it closes the list and leaves the sheet open, as a Select's list does (ADR 0055).
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;
let workspaceId: string;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  workspaceId = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Dark mode" });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the queued Idea's sheet and its Flow picker's list. */
async function openFlows(page: Page) {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  await sheet.getByRole("combobox", { name: "Flow", exact: true }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  return sheet;
}

test("Escape closes the Flows' list and leaves the sheet open", async ({ page }) => {
  const sheet = await openFlows(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("combobox", { name: "Flow", exact: true })).toHaveText(
    /^Grill/,
  );
});

test("a press on the sheet outside the list closes the list and leaves the sheet open", async ({
  page,
}) => {
  const sheet = await openFlows(page);
  await sheet.getByRole("heading", { name: "Dark mode" }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(sheet).toBeVisible();
});
