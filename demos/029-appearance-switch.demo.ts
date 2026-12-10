import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #124: Settings lets the Owner pick the Appearance on this Device, kept across reloads. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Appearance switch in Settings", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`${h.base}/settings`);
  await chapter(page, "Appearance in Settings", "The phone is in dark mode");
  const section = page.getByRole("region", { name: "Appearance" });
  await section.scrollIntoViewIfNeeded();
  await expect(section).toBeVisible();
  await spotlight(section, "Follow the phone, by default");

  await chapter(page, "Pick Light", "It overrides the phone, on this Device only");
  await section.getByRole("radio", { name: "Light" }).click();
  await spotlight(section, "Light at once");

  await chapter(page, "Reload", "The choice is kept");
  await page.reload();
  const after = page.getByRole("region", { name: "Appearance" });
  await after.scrollIntoViewIfNeeded();
  await spotlight(after, "Still Light after a reload");

  await chapter(page, "Back to Follow the phone", "Dark again, like the phone");
  await after.getByRole("radio", { name: "Follow the phone" }).click();
  await spotlight(after, "Following the phone again");
});
