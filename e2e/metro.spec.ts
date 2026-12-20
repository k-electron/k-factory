import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openEmptyFlows } from "./flows.ts";

/** #95: on a wide screen the Metro line runs left to right, with Route names on its arcs. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("on a wide screen each Flow is a row of its own, left to right, in its colour", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the wide layout");
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  // A new Workspace's Flows are all empty, folded under one row (ticket 500).
  await openEmptyFlows(page);
  const { flows } = await h.state();
  let above = -1;
  for (const flow of flows) {
    const row = page.getByRole("region", { name: `${flow.name} line` });
    await expect(row).toHaveAttribute("data-flow-color", flow.color);
    const box = await row.boundingBox();
    expect(box?.y ?? 0, flow.name).toBeGreaterThan(above);
    above = box?.y ?? 0;
  }
  const grillLine = page.getByRole("region", { name: "Grill line" });
  const grill = await grillLine.getByRole("region", { name: "Grill" }).boundingBox();
  const spec = await grillLine.getByRole("region", { name: "Spec" }).boundingBox();
  expect(spec?.x ?? 0).toBeGreaterThan(grill?.x ?? 0);
  expect(Math.abs((spec?.y ?? 0) - (grill?.y ?? 0))).toBeLessThan(40);
  await expect(page.getByRole("tablist", { name: "Flows" })).toHaveCount(0);
  await expect(
    grillLine.locator("svg [data-line-name]").filter({ hasText: "Needs more grilling" }),
  ).toBeAttached();
  // Spec is on Wayfinder too: the same Stage, a stop on each line that holds it.
  await expect(
    page
      .getByRole("region", { name: "Wayfinder line" })
      .getByRole("region", { name: "Spec" }),
  ).toBeVisible();
});
