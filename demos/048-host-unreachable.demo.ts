import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * Ticket 171: losing the Host says so under the TopBar, with how old the page's data is, and
 * goes once the Host answers. A first load that fails offers Retry instead of a Spinner that
 * never ends.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
  await h.api("POST", "/api/workspaces", { folder: h.project });
  // More Workspaces, so the page that stays under the notice shows.
  for (const name of ["beta", "gamma", "delta"]) {
    const folder = join(h.root, "projects", name);
    mkdirSync(folder, { recursive: true });
    await h.api("POST", "/api/workspaces", { folder });
  }
});

test.afterEach(async () => {
  await h.close();
});

const notice = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Can't reach the Host" });
const workspace = (page: Page) => page.getByText("alpha", { exact: true });

test("Losing the Host", async ({ page }) => {
  await page.clock.install();
  await page.goto(`${h.base}/`);
  await expect(workspace(page)).toBeVisible();

  await chapter(page, "The Host goes away", "k-factory stops answering");
  const start = await h.down();
  await expect(notice(page)).toBeVisible();
  await spotlight(notice(page), "It slides in over the page, which stays put");
  await spotlight(
    page.getByText("gamma", { exact: true }),
    "What was shown stays, to read while you wait",
  );
  await page.clock.fastForward("03:00");
  await expect(notice(page)).toContainText("3 min ago");
  await spotlight(
    notice(page),
    "It says how old what you see is, and can't be dismissed",
  );

  await chapter(page, "The Host comes back", "Nothing to tap");
  await start();
  await expect(notice(page)).toBeHidden({ timeout: 10_000 });
  await spotlight(workspace(page), "The notice fades and the page catches up");

  await chapter(page, "A first load that fails", "Instead of a Spinner that never ends");
  const state = /\/api\/state$/;
  await page.route(state, (route) => route.abort());
  await page.goto(`${h.base}/`);
  await expect(notice(page)).toBeVisible();
  await spotlight(notice(page), "It says nothing has loaded yet, and offers Retry");
  await page.unroute(state);
  await tap(notice(page).getByRole("button", { name: "Retry" }));
  await expect(workspace(page)).toBeVisible();
  await spotlight(workspace(page), "Retry loads it, and the page fades in");
});
