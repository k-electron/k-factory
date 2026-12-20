/**
 * The board draws each Stage's Routes (#65): on a wide screen as named arcs over the Metro line
 * (#95), the back ones dashed. The Idea's sheet lists them in words on every screen.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openEmptyFlows } from "./flows.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The drawn line that carries a Route's name. */
const line = (page: Page, name: string) =>
  page
    .locator("svg g", { has: page.locator(`[data-line-name="${name}"]`) })
    .locator("path");

test("each Route is drawn with its name, and a Route back to an earlier Stage is dashed", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "names show on the wide line");
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  // A new Workspace's Flows are all empty, folded under one row (ticket 500).
  await openEmptyFlows(page);

  for (const [name, kind] of [
    // Small's line runs Grill → Implement along this Route (#100).
    ["Small: build it now", "main"],
    ["Needs more grilling", "back"],
    ["Fixed", "main"],
  ] as const) {
    await expect(line(page, name).first()).toHaveAttribute("data-line-kind", kind);
  }
  // A Route to another Flow is a transfer: offered in the Idea's sheet, not drawn.
  await expect(line(page, "Turned out small")).toHaveCount(0);
  await expect(line(page, "Too big: chart a map")).toHaveCount(0);
  await expect(line(page, "Answered")).toHaveCount(0);
  await expect(line(page, "No fog: grill it")).toHaveCount(0);
  await expect(line(page, "Ready for a human")).toHaveCount(0);
  await expect(line(page, "Needs more grilling").first()).toHaveAttribute(
    "stroke-dasharray",
    /\d/,
  );
  await expect(line(page, "Fixed").first()).not.toHaveAttribute("stroke-dasharray", /./);
});
