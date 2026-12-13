import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 357: Override a Stage is a Combobox (Base UI's, from shadcn's `base-nova`), opened from
 * Workspace settings, a Drawer on a phone and a Radix Sheet on a wider screen. Its list is a
 * layer of its own: a press in it picks, and Escape closes it, each leaving the sheet open. From
 * 768 px an Override's three Selects sit side by side.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("Override a Stage's list takes its presses and its Escape, leaving the sheet open", async ({
  page,
}) => {
  const { body } = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const address = `${h.base}/w/${body.id}/settings`;
  await page.goto(address);
  const sheet = page.getByRole("dialog", { name: "alpha" });
  const override = sheet.getByRole("combobox", { name: "Override a Stage" });

  await override.click();
  await expect(page.getByRole("option", { name: /^Grill\b/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(sheet).toBeVisible();
  await expect(page).toHaveURL(address);

  // Typing filters the Stages.
  await override.click();
  await page.getByRole("combobox", { name: "Filter Stages" }).fill("Revi");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: /^Review\b/ }).click();
  await expect(sheet.getByRole("group", { name: "Review" })).toBeVisible();
  await expect(page).toHaveURL(address);
});

test("from 768 px an Override's three Selects sit side by side", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  const { body } = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const review = (await h.state()).stages.find((stage) => stage.name === "Review");
  await h.api("PUT", `/api/workspaces/${body.id}/overrides/${review?.id}`, {
    model: "haiku",
  });
  await page.goto(`${h.base}/w/${body.id}/settings`);
  const row = page.getByRole("dialog", { name: "alpha" }).getByRole("group", {
    name: "Review",
  });
  const tops = [];
  for (const name of ["Model", "Effort", "Advisor"]) {
    tops.push((await row.getByRole("combobox", { name }).boundingBox())?.y ?? -1);
  }
  expect(tops[1]).toBeCloseTo(tops[0] ?? 0, 0);
  expect(tops[2]).toBeCloseTo(tops[0] ?? 0, 0);
});
