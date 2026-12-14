import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 436 (spec #173, Storyboard 15, step 3): deleting a Workspace lands Home in the place of
 * the Workspace's history entries (design language 3.1), so the phone's Back from Home never
 * reaches the deleted Workspace's board or settings, not even for the moment it takes the app to
 * send a gone address Home.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // Every address the page shows, so a Back that only passes through one is seen.
  await context.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const note = () => seen.push(location.pathname);
    window.addEventListener("popstate", note);
    for (const name of ["pushState", "replaceState"] as const) {
      const original = history[name].bind(history);
      history[name] = (...args: Parameters<History["pushState"]>) => {
        original(...args);
        note();
      };
    }
  });
});

test.afterEach(async () => {
  await h.close();
});

const seenSince = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: string[] }).seen.splice(0));

async function deleteFromSettings(page: Page, id: string): Promise<void> {
  const settings = page.getByRole("dialog").filter({ hasText: "Workspace settings" });
  await expect(settings).toBeVisible();
  await untilSheetRests(page);
  await settings.getByRole("button", { name: "Delete Workspace" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete Workspace" })
    .click();
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(page.getByRole("heading", { name: "k-factory", level: 1 })).toBeVisible();
  await expect.poll(async () => (await h.state()).workspaces.length).toBe(0);
  expect(id).not.toBe("");
}

async function newWorkspace(): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  return ws.body.id;
}

test("deleting a Workspace from its board's settings lands Home, and Back never opens it", async ({
  page,
}) => {
  const id = await newWorkspace();
  await page.goto(`${h.base}/settings`);
  await page.goto(h.base);
  await page.getByRole("button", { name: /^alpha/ }).click();
  await expect(page).toHaveURL(`${h.base}/w/${id}`);
  await page.getByRole("button", { name: "Workspace settings" }).click();
  await deleteFromSettings(page, id);
  await seenSince(page);

  await page.goBack();

  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  expect(await seenSince(page)).not.toContainEqual(expect.stringContaining(`/w/${id}`));
});

test("deleting a Workspace from a link to its settings lands Home, and Back never opens it", async ({
  page,
}) => {
  const id = await newWorkspace();
  await page.goto(`${h.base}/settings`);
  await page.goto(`${h.base}/w/${id}/settings`);
  await deleteFromSettings(page, id);
  await seenSince(page);

  await page.goBack();

  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  expect(await seenSince(page)).not.toContainEqual(expect.stringContaining(`/w/${id}`));
});

test("deleting a Workspace whose board was opened from another place puts Home past its entries", async ({
  page,
}) => {
  const id = await newWorkspace();
  await page.goto(`${h.base}/settings`);
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  // Settings names its tab in the address first, in place of the bare one (ticket 359); a step
  // pushed before then would be the entry that naming replaces.
  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  // The board opened from Settings, as the app's own step does: an entry of its own, then
  // the popstate the route module follows.
  await page.evaluate((board) => {
    history.pushState({ at: 1, openedFrom: "/settings?tab=pipeline" }, "", board);
    dispatchEvent(new PopStateEvent("popstate"));
  }, `/w/${id}`);
  await expect(page.getByRole("button", { name: "Workspace settings" })).toBeVisible();
  await page.getByRole("button", { name: "Workspace settings" }).click();
  await deleteFromSettings(page, id);
  await seenSince(page);

  await page.goBack();

  await expect(page).toHaveURL(`${h.base}/settings?tab=pipeline`);
  expect(await seenSince(page)).not.toContainEqual(expect.stringContaining(`/w/${id}`));
});
