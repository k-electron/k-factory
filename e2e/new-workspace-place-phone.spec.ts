import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { worldOf } from "./storyboard-world.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 260 (Storyboards 1 and 14): Home's one loud control is opening a Workspace, so New
 * Workspace, the rarest job on Home, is a quiet outline Button under the cards. The first run
 * keeps one default `New Workspace` in its Empty, and every control that adds a Workspace says
 * so in the same words.
 */
let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Every button on the page that opens the New Workspace Dialog, by what it reads. */
const addsAWorkspace = (page: Page) => page.getByRole("button", { name: /Workspace$/ });
const defaults = (page: Page) =>
  page.locator('[data-slot="button"][data-variant="default"]');

test("with Workspaces, New Workspace is a quiet outline Button under the cards, and opens its Dialog", async ({
  page,
}) => {
  const world = worldOf(h);
  for (const name of ["alpha", "beta"]) await world.workspace(name);
  await page.goto(h.base);
  const cards = page.locator("[data-slot=workspace-card]");
  await expect(cards).toHaveCount(2);

  const add = page.getByRole("button", { name: "New Workspace", exact: true });
  await expect(add).toBeInViewport();
  await expect(addsAWorkspace(page)).toHaveCount(1);
  await expect(add).toHaveAttribute("data-variant", "outline");
  // Not in the TopBar: under the last card.
  await expect(
    page.getByRole("banner").getByRole("button", { name: /Workspace/ }),
  ).toHaveCount(0);
  const last = await cards.last().boundingBox();
  const box = await add.boundingBox();
  expect(box && last && box.y >= last.y + last.height).toBe(true);
  // 44 px on touch (ticket 175).
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);
  // Nothing needs the Owner, so Home has no default Button (Storyboard 1).
  await expect(defaults(page)).toHaveCount(0);

  await add.click();
  await expect(page.getByRole("dialog", { name: "New Workspace" })).toBeVisible();
});

test("on the first run, Home shows exactly one New Workspace, the Empty's default", async ({
  page,
}) => {
  await page.goto(h.base);
  await expect(page.getByText("No Workspaces yet")).toBeVisible();
  await expect(addsAWorkspace(page)).toHaveCount(1);
  const add = page.getByRole("button", { name: "New Workspace", exact: true });
  await expect(add).toHaveAttribute("data-variant", "default");
  await expect(defaults(page)).toHaveCount(1);
});
