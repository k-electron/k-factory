import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { recordMotion, shiftDuring } from "./motion.ts";
import { pageChanged } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 419: a Move taken on the Idea's sheet leaves the sheet as the Owner pressed it. When
 * the changes stream brings the moved Idea before the Move's own answer, the sheet used to
 * redraw for the new Stage while still on screen, its fields jumping up as its Routes changed
 * (design language §1.6 rule 5: on a page change nothing on the leaving page moves).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await h.close();
});

/** An Idea at Grill with its Session running, its sheet open on the board. */
async function sheetAtGrill(page: import("@playwright/test").Page) {
  const { body: ws } = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const { body: idea } = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.id}/ideas`,
    { title: "Share sheet" },
  );
  const { stages, flows } = await h.state();
  await h.api("POST", `/api/ideas/${idea.id}/moves`, {
    to: stages.find((each) => each.name === "Grill")?.id,
    flowId: flows.find((each) => each.name === "Grill")?.id,
  });
  await expect
    .poll(async () => (await h.state()).sessions.some((each) => each.ideaId === idea.id))
    .toBe(true);
  await page.goto(`${h.base}/w/${ws.id}`);
  await page.getByRole("button", { name: "Share sheet", exact: true }).tap();
  const sheet = page.getByRole("dialog", { name: "Share sheet" });
  // Grill forks: Spec is picked first, and the one Button then takes it (#896).
  await untilSheetRests(page);
  await sheet.getByRole("radio", { name: "Move to Spec" }).tap();
  await expect(sheet.getByRole("button", { name: "Move to Spec" })).toBeInViewport();
  await page.waitForTimeout(800);
  return { sheet, idea: idea.id };
}

test("a Route taken on the sheet moves nothing on it, even when the moved Idea arrives first", async ({
  page,
}) => {
  const { sheet, idea } = await sheetAtGrill(page);
  const spec = (await h.state()).stages.find((each) => each.name === "Spec")?.id;
  // The Move's answer waits until the changes stream has brought the moved Idea to the page.
  await page.route("**/api/ideas/*/moves", async (route) => {
    const answer = await route.fetch();
    await expect
      .poll(async () => (await h.state()).ideas.find((each) => each.id === idea)?.stageId)
      .toBe(spec);
    await page.waitForTimeout(500);
    await route.fulfill({ response: answer });
  });
  const shift = await shiftDuring(page, async () => {
    await sheet.getByRole("button", { name: "Move to Spec" }).tap();
    await expect(page).toHaveURL(/\/s\//);
    await pageChanged(page);
  });
  expect(shift, "the sheet holds still as the Move leaves it").toBeLessThan(0.001);
});

test("a Move that fails keeps the sheet as it was and says why at the Route", async ({
  page,
}) => {
  const { sheet } = await sheetAtGrill(page);
  await page.route("**/api/ideas/*/moves", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
  );
  await sheet.getByRole("button", { name: "Move to Spec" }).tap();
  await expect(page.locator("[data-callout]")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Move to Spec" })).toBeEnabled();
  await expect(page).toHaveURL(/\/i\//);
});
