/**
 * Issue 446: a Select's trigger that asks for the touch target is 44 px tall on a phone (design
 * language §1.4), though the trigger's own default height would otherwise outrank it.
 */
import { resolve } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const TARGET = 44;

async function height(trigger: Locator): Promise<number> {
  await expect(trigger).toBeVisible();
  return (await trigger.boundingBox())?.height ?? 0;
}

test("Start's Flow picker is a 44 px target on a phone", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();

  const picker = page.getByRole("dialog").getByRole("combobox", { name: "Flow" });
  // Polled: the Drawer opens by a transform, so mid-slide the box can read a hair under its size.
  await expect.poll(() => height(picker)).toBeGreaterThanOrEqual(TARGET);
});

test("the Design page's Select specimens are 44 px targets on a phone", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);

  for (const name of ["Stage", "Stage of Faster sync"]) {
    const trigger = page.getByRole("combobox", { name, exact: true });
    expect(await height(trigger), name).toBeGreaterThanOrEqual(TARGET);
  }
});
