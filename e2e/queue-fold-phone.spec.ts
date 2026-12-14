import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { shiftDuring } from "./motion.ts";
import { touchDrag } from "./touch.ts";

/**
 * #259 (tickets 517 and 518, Storyboard 10 step 2): on a phone the Idea queue is one full-width
 * well, its chips at full width and the add form under them. A long queue shows its last five
 * Ideas and a `Show all N` that opens the rest in place, which the Device remembers, so the Flow
 * tabs stay on the first screen.
 */
let h: Harness;

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const title = (index: number) => `Idea ${String(index).padStart(2, "0")}`;

/** A Workspace with `count` Ideas queued, `Idea 01` first, and its board open. */
async function queueOf(page: Page, count: number): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  for (let index = 1; index <= count; index++)
    await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: title(index) });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  return ws.body.id;
}

const queueOn = (page: Page) =>
  page.getByRole("region", { name: "Idea queue", exact: true });
const chipsIn = (queue: Locator) => queue.getByRole("button", { name: /^Idea \d\d$/ });
const titlesIn = (queue: Locator) =>
  chipsIn(queue).evaluateAll((chips) =>
    chips.map((chip) => chip.getAttribute("aria-label")),
  );

async function box(locator: Locator) {
  const drawn = await locator.boundingBox();
  if (!drawn) throw new Error("not drawn");
  return drawn;
}

test("with twenty queued Ideas the last five show, and the Flow tabs are on the first screen", async ({
  page,
}) => {
  await queueOf(page, 20);
  const queue = queueOn(page);
  await expect(chipsIn(queue)).toHaveCount(5);
  expect(await titlesIn(queue)).toEqual([16, 17, 18, 19, 20].map(title));
  await expect(queue.getByRole("button", { name: "Show all 20" })).toBeVisible();
  // The well has the room: its pill says its whole name beside a two-digit count.
  const name = queue.locator("[data-stop] span").filter({ hasText: "Idea queue" });
  expect(await name.evaluate((span) => span.scrollWidth <= span.clientWidth)).toBe(true);

  const tabs = await box(page.getByRole("tablist", { name: "Flows" }));
  const screen = page.viewportSize();
  if (!screen) throw new Error("no screen");
  expect(tabs.y + tabs.height).toBeLessThanOrEqual(screen.height);
});

test("the queue is one full-width block: its chips span it and Add sits under them", async ({
  page,
}) => {
  await queueOf(page, 3);
  const queue = queueOn(page);
  await expect(chipsIn(queue)).toHaveCount(3);
  // Nothing folds at five or fewer.
  await expect(queue.getByRole("button", { name: /^Show / })).toHaveCount(0);

  const block = await box(queue);
  const screen = page.viewportSize();
  if (!screen) throw new Error("no screen");
  // The block spans the board, less its margins.
  expect(block.width).toBeGreaterThan(screen.width - 48);
  const last = await box(chipsIn(queue).last());
  // A chip spans the block, less its padding.
  expect(last.width).toBeGreaterThan(block.width - 32);
  const field = await box(queue.getByRole("textbox", { name: "New Idea" }));
  expect(field.y).toBeGreaterThanOrEqual(last.y + last.height);
  // The heading, the Stop's pill, is on top.
  const pill = await box(queue.locator("[data-stop]"));
  expect(pill.y + pill.height).toBeLessThanOrEqual((await box(chipsIn(queue).first())).y);
});

test("Show all opens the rest in place, nothing shifts, and the Device keeps it open", async ({
  page,
}) => {
  await queueOf(page, 8);
  const queue = queueOn(page);
  const showAll = queue.getByRole("button", { name: "Show all 8" });
  await expect(showAll).toHaveAttribute("aria-expanded", "false");
  await page.waitForTimeout(900);

  const opening = await shiftDuring(page, async () => {
    await showAll.click();
    await expect(chipsIn(queue)).toHaveCount(8);
  });
  expect(opening).toBeLessThan(0.001);
  // The older ones open above the five, in the queue's order; the button stays under the chips.
  expect(await titlesIn(queue)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(title));
  const fewer = queue.getByRole("button", { name: "Show fewer" });
  await expect(fewer).toHaveAttribute("aria-expanded", "true");
  expect((await box(fewer)).y).toBeGreaterThan((await box(chipsIn(queue).last())).y);

  await page.reload();
  await expect(chipsIn(queueOn(page))).toHaveCount(8);
  await page.waitForTimeout(900);

  const folding = await shiftDuring(page, async () => {
    await queueOn(page).getByRole("button", { name: "Show fewer" }).click();
    await expect(chipsIn(queueOn(page))).toHaveCount(5);
  });
  expect(folding).toBeLessThan(0.001);
  await page.reload();
  await expect(chipsIn(queueOn(page))).toHaveCount(5);
  await expect(queueOn(page).getByRole("button", { name: "Show all 8" })).toBeVisible();
});

test("a new Idea lands just above the form, the oldest shown folds away, and the form stays put", async ({
  page,
}) => {
  await queueOf(page, 6);
  const queue = queueOn(page);
  const field = queue.getByRole("textbox", { name: "New Idea" });
  await expect(chipsIn(queue)).toHaveCount(5);
  // The title typed is the Workspace's draft on this Device (ticket 185).
  await field.fill("Idea 07");
  await page.reload();
  await expect(field).toHaveValue("Idea 07");
  await page.waitForTimeout(900);

  const before = await box(field);
  const shift = await shiftDuring(page, async () => {
    await queue.getByRole("button", { name: "Add Idea" }).click();
    await expect(queue.getByRole("button", { name: "Show all 7" })).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  await expect(field).toHaveValue("");
  expect(await titlesIn(queue)).toEqual([3, 4, 5, 6, 7].map(title));
  expect((await box(field)).y).toBeCloseTo(before.y, 0);
});

test(
  "a chip dropped on a folded queue lands in it",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const ws = await queueOf(page, 0);
    for (let index = 1; index <= 7; index++)
      await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: title(index) });
    const ideas = (await h.state()).ideas;
    const last = ideas.find((idea) => idea.title === title(7));
    const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
    await h.api("POST", `/api/ideas/${last?.id}/moves`, { to: grill?.id });
    const queue = queueOn(page);
    await expect(queue.getByRole("button", { name: "Show all 6" })).toBeVisible();

    const chip = page
      .getByRole("tabpanel")
      .getByRole("button", { name: title(7), exact: true });
    await touchDrag(
      page,
      chip,
      queue.locator("[data-stop]"),
      600,
      "Back to the Idea queue",
    );
    await expect
      .poll(
        async () => (await h.state()).ideas.find((idea) => idea.id === last?.id)?.stageId,
      )
      .toBeNull();
    await expect(queue.getByRole("button", { name: "Show all 7" })).toBeVisible();
    await expect(
      queue.getByRole("button", { name: title(7), exact: true }),
    ).toBeVisible();
  },
);
