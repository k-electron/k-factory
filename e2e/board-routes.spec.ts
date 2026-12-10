/** The board shows each Stage's Routes, with back moves marked (#65), on phone and desktop. */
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

/** The Routes a Stage lists on the board, one list item each. */
function routesOn(page: Page, stageName: string) {
  return page
    .getByRole("region", { name: stageName })
    .getByRole("list", { name: `${stageName} Routes` })
    .getByRole("listitem");
}

test("each Stage lists its Routes, and a Route back to an earlier Stage is marked", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await expect(routesOn(page, "Grill")).toHaveText([
    "Move to Spec",
    "Small fix: skip the spec → Build",
  ]);
  await expect(routesOn(page, "Spec")).toHaveText([
    "Move to Tickets",
    "Back: Needs more grilling → Grill",
  ]);
  await expect(routesOn(page, "Review")).toHaveText([
    "Finish",
    "Back: Changes requested → Build",
  ]);
  await expect(
    page
      .getByRole("region", { name: "Idea queue" })
      .getByRole("list", { name: /Routes/ }),
  ).toHaveCount(0);
});
