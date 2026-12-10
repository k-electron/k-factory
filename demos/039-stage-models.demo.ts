import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, webDir } from "./lib.ts";

/**
 * #98: each Stage comes with the Owner's models: grills and wayfinders in Opus, implements in
 * Sonnet with an Opus advisor. Settings shows them on each Stage, where they can be changed.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** The Settings card of the Stage named `name`. */
const card = (page: Page, name: string) =>
  page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: new RegExp(`\\d+\\. ${name}$`) }) })
    .first();

test("Models per Stage", async ({ page }) => {
  await page.goto(`${h.base}/settings`);
  await chapter(page, "Models per Stage", "Your defaults, set on every Stage");

  const grill = card(page, "Grill");
  await grill.getByLabel("Model").scrollIntoViewIfNeeded();
  await expect(grill.getByLabel("Model")).toContainText(/opus/i);
  await spotlight(grill.getByLabel("Model"), "Grill runs in Opus");

  const build = card(page, "Build");
  await build.getByLabel("Model").scrollIntoViewIfNeeded();
  await expect(build.getByLabel("Model")).toContainText(/sonnet/i);
  await spotlight(build.getByLabel("Model"), "Build runs in Sonnet");
  await expect(build.getByLabel("Advisor")).toContainText(/opus/i);
  await spotlight(build.getByLabel("Advisor"), "with Opus as its advisor");
  await spotlight(build, "Each Stage's Launch options can be changed here");
});
