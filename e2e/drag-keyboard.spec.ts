import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * #97: an Idea chip is dragged without a pointer. Space picks it up, the arrow keys go between
 * the stops it can reach, Space drops it and Escape puts it back, and a live region says what
 * each drop would do. Enter still opens the Idea's sheet.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" at Review on the Grill line. */
async function workspaceAtReview() {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    { title: "Dark mode" },
  );
  const review = (await h.state()).stages.find((s) => s.name === "Review");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: review?.id });
  return ws.body.id;
}

async function darkMode() {
  const idea = (await h.state()).ideas.find((i) => i.title === "Dark mode");
  if (!idea) throw new Error("no Dark mode");
  return idea;
}

const chip = (page: Page) => page.getByRole("button", { name: "Dark mode", exact: true });
const liveRegion = (page: Page) => page.locator("[id^=DndLiveRegion]");

/**
 * Picks the chip up with Space. The keyboard sensor starts listening for the arrows on a
 * timer of its own once it has picked the chip up, so this waits for the page's next timer turn.
 */
async function pickUp(page: Page) {
  await chip(page).focus();
  await page.keyboard.press("Space");
  await expect(liveRegion(page)).toContainText("Picked up Dark mode");
  await page.evaluate(() => new Promise((done) => setTimeout(done, 0)));
}

test("with the keyboard alone an Idea goes from Review to Retro by its Merged Route, into its Session", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${await workspaceAtReview()}`);
  // A slow answer from the Host, so what the drop says can be heard before the Move lands.
  await page.route("**/api/ideas/*/moves", async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await pickUp(page);
  await page.keyboard.press("ArrowDown");
  await expect(liveRegion(page)).toContainText("Dark mode over Retro: Merged, to Retro.");
  await page.keyboard.press("Space");
  await expect(liveRegion(page)).toContainText("Dark mode: Merged, to Retro.");
  await expect.poll(async () => (await h.state()).moves.at(-1)?.routeName).toBe("Merged");
  const retro = (await h.state()).stages.find((s) => s.name === "Retro");
  expect((await darkMode()).stageId).toBe(retro?.id);
  // The Move opens Retro's Session, so it lands there (ticket 180), and Back returns to the board.
  await expect(page).toHaveURL(/\/s\//);
  await page.goBack();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  // The Space that drops it opens no sheet.
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the live region reads what each drop would do as the arrows go stop to stop", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${await workspaceAtReview()}`);
  await pickUp(page);
  await page.keyboard.press("ArrowUp");
  await expect(liveRegion(page)).toContainText(
    "Dark mode over Build: Changes requested, to Build.",
  );
  await page.keyboard.press("ArrowUp");
  await expect(liveRegion(page)).toContainText(
    "Dark mode over Tickets: Move to Tickets.",
  );
  await page.keyboard.press("Escape");
});

test("Escape puts the chip back with nothing recorded", async ({ page }) => {
  await page.goto(`${h.base}/w/${await workspaceAtReview()}`);
  const before = (await h.state()).moves.length;
  const at = (await darkMode()).stageId;
  await pickUp(page);
  await page.keyboard.press("ArrowDown");
  await expect(liveRegion(page)).toContainText("over Retro");
  await page.keyboard.press("Escape");
  await expect(liveRegion(page)).toContainText("Dark mode put back. Nothing moved.");
  expect((await h.state()).moves).toHaveLength(before);
  expect((await darkMode()).stageId).toBe(at);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a chip tells those who hear the board how to pick it up", async ({ page }) => {
  await page.goto(`${h.base}/w/${await workspaceAtReview()}`);
  await expect(chip(page)).toHaveAccessibleDescription(/^Grill.*To move it, press Space/);
});

test("Enter on a chip still opens its sheet", async ({ page }) => {
  await page.goto(`${h.base}/w/${await workspaceAtReview()}`);
  await chip(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});
