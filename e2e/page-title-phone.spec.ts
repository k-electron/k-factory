import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 453 (#172, principle 17): the page title counts what needs the Owner, `(1) Place ·
 * k-factory`, for another browser tab or the phone's app switcher; and a Session's page shows
 * its own Waiting or Bell at the end of its TopBar's title (Storyboards 2 and 3).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("the page title and the Session's TopBar gain Waiting as it starts, and lose it as it goes on", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await expect(page).toHaveTitle("Dark mode · k-factory");
  const mark = page.locator("[data-slot=topbar]").getByRole("img", {
    name: "Waiting for you",
  });
  await expect(mark).toHaveCount(0);

  await h.send(sessionId, "/ask");
  await expect(page).toHaveTitle("(1) Dark mode · k-factory");
  await expect(mark).toBeVisible();

  await h.send(sessionId, "go on");
  await expect(page).toHaveTitle("Dark mode · k-factory");
  await expect(mark).toHaveCount(0);

  // Home counts it too: it is across every Workspace.
  await h.send(sessionId, "/ask");
  await page.goto(h.base);
  await expect(page).toHaveTitle("(1) Home · k-factory");
});
