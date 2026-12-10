import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** #95: on a wide screen the Metro line runs left to right, with Route names on its arcs. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("on a wide screen the stops run left to right and the arcs carry Route names", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the wide layout");
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  const queue = await page.getByRole("region", { name: "Idea queue" }).boundingBox();
  const grill = await page.getByRole("region", { name: "Grill" }).boundingBox();
  expect(grill?.x ?? 0).toBeGreaterThan(queue?.x ?? 0);
  expect(Math.abs((grill?.y ?? 0) - (queue?.y ?? 0))).toBeLessThan(40);
  await expect(
    page.locator("svg [data-line-name]").filter({ hasText: "Merged" }),
  ).toBeAttached();
});
