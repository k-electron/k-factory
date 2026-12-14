import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { AppState, Flow } from "../src/shared/api.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 499 (#258, Storyboard 1 step 2): on a phone only the Flows with work have tabs, in the
 * board's order and fitting the width; every other Flow is a row under More.
 */
let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async ({ page }) => {
  // A state read still on its way through a faked route as the Host closes fails nothing.
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await h.close();
});

/**
 * alpha, with Ideas on Grill (2), Wayfinder (1) and Decide (1), as #258 measured, or without
 * Decide's where `decide` is false.
 */
async function busyBoard(decide = true): Promise<{ workspace: string; queued: string }> {
  const world = worldOf(h);
  const workspace = await world.workspace("alpha");
  const queued = await world.idea(workspace, "Price alerts");
  await world.move(await world.idea(workspace, "Share sheet"), "Grill", "Grill");
  await world.move(await world.idea(workspace, "Dark mode"), "Spec", "Grill");
  await world.move(
    await world.idea(workspace, "Search everything"),
    "Chart",
    "Wayfinder",
  );
  if (decide)
    await world.move(await world.idea(workspace, "Which index?"), "Decide", "Decide");
  await world.synced();
  return { workspace, queued };
}

const tabNames = (page: Page) =>
  page
    .getByRole("tablist", { name: "Flows" })
    .getByRole("tab")
    .evaluateAll((tabs) =>
      tabs.map((tab) => (tab.textContent ?? "").replace(/\d.*$/, "")),
    );

/** Whether the Flow tabs' row would scroll sideways. */
const scrollsSideways = (page: Page) =>
  page
    .getByRole("tablist", { name: "Flows" })
    .evaluate((list) => list.scrollWidth > list.clientWidth + 1);

/** Whether every Flow tab sits wholly inside the screen's width. */
const allInView = (page: Page) =>
  page
    .getByRole("tablist", { name: "Flows" })
    .getByRole("tab")
    .evaluateAll((tabs) =>
      tabs.every((tab) => {
        const box = tab.getBoundingClientRect();
        return box.left >= 0 && box.right <= window.innerWidth;
      }),
    );

test("the Flows with work have tabs in view, and no empty Flow has one", async ({
  page,
}) => {
  const { workspace } = await busyBoard();
  await page.goto(`${h.base}/w/${workspace}`);
  await expect.poll(() => tabNames(page)).toEqual(["Grill", "Wayfinder", "Decide"]);
  expect(await scrollsSideways(page)).toBe(false);
  expect(await allInView(page)).toBe(true);
  await expect(page.getByRole("tab", { name: /^Small/ })).toHaveCount(0);
});

test("More lists the other Flows, and picking one shows its line and its address", async ({
  page,
}) => {
  const { workspace } = await busyBoard();
  const { flows } = await h.state();
  await page.goto(`${h.base}/w/${workspace}`);
  const more = page.getByRole("button", { name: "More Flows" });
  await expect(more).toBeVisible();
  await more.click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveText([
    /^Small\s*0/,
    /^Triage\s*0/,
    /^Diagnose\s*0/,
    /^Prototype\s*0/,
    /^Research\s*0/,
  ]);
  await menu.getByRole("menuitem", { name: /^Diagnose/ }).click();
  const diagnose = flows.find((each) => each.name === "Diagnose")?.id ?? "";
  await expect(page).toHaveURL(`${h.base}/w/${workspace}?flow=${diagnose}`);
  // While shown it has a tab, in the board's order; a 412 px phone has room for three beside
  // More, so Decide, the least busy, waits under More meanwhile.
  await expect(page.getByRole("tab", { name: /^Diagnose/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect.poll(() => tabNames(page)).toEqual(["Grill", "Wayfinder", "Diagnose"]);
  await expect(page.getByRole("tabpanel")).toContainText("Diagnose");
  // Back undoes it, and the empty Flow goes back under More.
  await page.goBack();
  await expect.poll(() => tabNames(page)).toEqual(["Grill", "Wayfinder", "Decide"]);
});

test("an Idea moving onto an empty Flow gives that Flow a tab", async ({ page }) => {
  const { workspace, queued } = await busyBoard(false);
  await page.goto(`${h.base}/w/${workspace}`);
  await expect.poll(() => tabNames(page)).toEqual(["Grill", "Wayfinder"]);
  await worldOf(h).move(queued, "Triage", "Triage");
  await expect.poll(() => tabNames(page)).toEqual(["Grill", "Wayfinder", "Triage"]);
  expect(await scrollsSideways(page)).toBe(false);
});

test("with twelve Flows and four holding work, the tabs don't scroll sideways", async ({
  page,
}) => {
  const { workspace, queued } = await busyBoard();
  await worldOf(h).move(queued, "Grill", "Small");
  await page.route("**/api/state", async (route) => {
    const response = await route.fetch();
    const state = (await response.json()) as AppState;
    const grill = state.flows[0] as Flow;
    const four = ["Spike", "Docs", "Release", "Hotfix"].map((name, index) => ({
      ...grill,
      id: `mine-${index}`,
      name,
      color: "gray",
    }));
    await route.fulfill({
      response,
      json: { ...state, flows: [...state.flows, ...four] },
    });
  });
  await page.goto(`${h.base}/w/${workspace}`);
  // Three fit beside More: Small, shown as it moved last, Grill, the busiest, and Wayfinder,
  // ahead of Decide by the board's order; Decide waits under More with its count.
  await expect.poll(() => tabNames(page)).toEqual(["Grill", "Small", "Wayfinder"]);
  expect(await scrollsSideways(page)).toBe(false);
  expect(await allInView(page)).toBe(true);
  await page.getByRole("button", { name: "More Flows" }).click();
  await expect(page.getByRole("menuitem")).toHaveCount(9);
  await expect(page.getByRole("menuitem", { name: /^Decide/ })).toHaveText(/Decide\s*1/);
});
