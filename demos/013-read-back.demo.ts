import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { addIssue } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #88: changes made on GitHub reach the board, and the board says when it last read them. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** The phone coming back from the background, which makes the board read GitHub. */
const comeBack = (page: import("@playwright/test").Page) =>
  page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

test("GitHub changes reach the board", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  const status = page.getByRole("status", { name: "GitHub" });
  await expect(status).toHaveText("Read GitHub just now");
  await spotlight(status, "The board says when it last read the Workspace's Issues");

  await chapter(page, "Open an Issue on GitHub", "Labelled idea, from any computer");
  addIssue(h.project, { title: "Offline mode" });
  await comeBack(page);
  const offline = page.getByRole("button", { name: "Offline mode", exact: true });
  await expect(offline).toBeVisible();
  await spotlight(offline, "It lands in the Idea queue, no Session opened");

  await chapter(page, "Label an Issue stage:grill", "The label says which Stage");
  addIssue(h.project, { title: "Export to CSV", labels: ["idea", "stage:grill"] });
  await comeBack(page);
  const csv = page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Export to CSV", exact: true });
  await expect(csv).toBeVisible();
  await spotlight(csv, "It arrives at Grill, ready when you open its Session");
});
