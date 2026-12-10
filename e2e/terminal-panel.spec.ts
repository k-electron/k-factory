/** Wide screens show the Pipeline beside the terminal (#70); narrower ones the terminal alone. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const panel = (page: Page) => page.getByRole("region", { name: "Pipeline" });

test("a wide screen shows the Pipeline beside the terminal, with this Idea marked", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await openGrillSession(h, page);
    await expect(panel(page)).toBeVisible();
    await expect(
      panel(page).getByRole("list", { name: "Review Routes" }).getByRole("listitem"),
    ).toHaveText(["Finish", "Back: Changes requested → Build"]);
    const grill = panel(page).getByRole("region", { name: "Grill" });
    await expect(grill.locator("[aria-current='true']")).toContainText("Dark mode");
    const terminal = await page.locator(".xterm-screen").boundingBox();
    const side = await panel(page).boundingBox();
    expect(side && terminal && side.x + side.width <= terminal.x).toBe(true);
  }
});

test("a phone or a tablet in portrait shows the terminal alone", async ({
  page,
}, info) => {
  if (info.project.name === "desktop")
    await page.setViewportSize({ width: 834, height: 1112 });
  await openGrillSession(h, page);
  await expect(page.locator(".xterm-screen")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});
