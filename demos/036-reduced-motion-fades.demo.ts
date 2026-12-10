import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * Ticket 187: with Reduce Motion on, what used to cut now fades in place. Recorded before and
 * after with `pnpm demo --before <ref>`, so the two play side by side.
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

test("Reduced motion fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Dark mode",
    })
  ).body.id;
  const stage = async (name: string) =>
    (await h.state()).stages.find((s: { name: string }) => s.name === name)?.id;
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage("Grill") });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toBeVisible();

  await chapter(
    page,
    "Reduce Motion is on",
    "Nothing should slide, and nothing should jump",
  );
  await tap(chip);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(900);
  await tap(chip);
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(900);

  await chapter(page, "A Move from another device", "The chip changes Stage");
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage("Spec") });
  const moved = page
    .getByRole("region", { name: "Spec", exact: true })
    .getByRole("button", { name: "Dark mode", exact: true });
  await expect(moved).toBeVisible();
  await spotlight(moved, "It arrives at Spec", 1800);
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: await stage("Tickets") });
  await page.waitForTimeout(1500);
});
