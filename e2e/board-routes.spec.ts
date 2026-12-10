/**
 * The board draws each Stage's Routes (#65): on a wide screen as named arcs over the Metro line
 * (#95), the back ones dashed. The Idea's sheet lists them in words on every screen.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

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

  for (const [name, kind] of [
    ["Needs a prototype", "skip"],
    ["Too big: chart a map", "main"],
    ["Small: build it now", "skip"],
    ["Answered", "back"],
    ["Needs more grilling", "back"],
    ["Merged", "main"],
    ["Changes requested", "back"],
  ] as const) {
    await expect(line(page, name)).toHaveAttribute("data-line-kind", kind);
  }
  await expect(line(page, "Answered")).toHaveAttribute("stroke-dasharray", /\d/);
  await expect(line(page, "Merged")).not.toHaveAttribute("stroke-dasharray", /./);
});
