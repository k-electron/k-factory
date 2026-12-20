/**
 * Ticket 264, part 2: a Stage's or a Route's handle moves it with the keyboard, as the board's
 * keyboard drag does: Space picks it up, the arrow keys move it a place at a time, Space or
 * Enter drops it where it is, and Escape puts it back.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const stageList = (page: Page) => page.getByRole("list", { name: "Stages" });

const ids = async () => (await h.state()).stages.map((s) => s.id);

test("Space, the arrow keys and Space again move a Stage by its handle, and save the order", async ({
  page,
}) => {
  const { stages } = await h.state();
  const moved = stages[11];
  if (!moved) throw new Error("The Pipeline has fewer than 12 Stages");
  await page.goto(`${h.base}/settings?tab=pipeline`);
  const handle = stageList(page).getByRole("button", { name: `Drag ${moved.name}` });
  await handle.focus();
  await page.keyboard.press("Space");
  // Lifted: a screen reader hears where it is.
  await expect(page.getByRole("status").filter({ hasText: /Picked up/ })).toContainText(
    `Picked up ${moved.name}`,
  );
  for (let step = 0; step < 7; step++) await page.keyboard.press("ArrowUp");
  // Nothing is saved until it is dropped.
  expect(await ids()).toEqual(stages.map((s) => s.id));
  await expect(handle).toBeFocused();
  await page.keyboard.press("Space");

  await eventually(async () => {
    expect(await ids()).toEqual([
      ...stages.slice(0, 4).map((s) => s.id),
      moved.id,
      ...stages
        .slice(4)
        .filter((s) => s.id !== moved.id)
        .map((s) => s.id),
    ]);
  });
  await expect(stageList(page).getByRole("link").nth(4)).toHaveAccessibleName(
    new RegExp(`^${moved.name} `),
  );
});

test("Escape puts a lifted Stage back where it was, and nothing is saved", async ({
  page,
}) => {
  const { stages } = await h.state();
  const second = stages[1];
  if (!second) throw new Error("The Pipeline has fewer than 2 Stages");
  await page.goto(`${h.base}/settings?tab=pipeline`);
  const handle = stageList(page).getByRole("button", { name: `Drag ${second.name}` });
  await handle.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  // Held two places down: a screen reader hears where it would land.
  await expect(
    page.getByRole("status").filter({ hasText: `${second.name}, place 4 of` }),
  ).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("status").filter({ hasText: `${second.name} put back` }),
  ).toBeAttached();
  await expect(stageList(page).getByRole("link").nth(1)).toHaveAccessibleName(
    new RegExp(`^${second.name} `),
  );
  await page.waitForTimeout(300);
  expect(await ids()).toEqual(stages.map((s) => s.id));
});

test("a Route's handle moves it with the keyboard inside its Stage's editor, which stays open on Escape", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=pipeline`);
  await stageList(page)
    .getByRole("link", { name: /^Triage / })
    .click();
  const editor = page.getByRole("dialog", { name: "Triage" });
  await expect(editor).toBeVisible();
  const routes = async () =>
    (await h.state()).stages
      .find((s) => s.name === "Triage")
      ?.routes.map((route) => route.id) ?? [];
  const before = await routes();
  const handles = editor
    .getByRole("list", { name: "Triage Routes" })
    .getByRole("button", { name: /^Drag Route / });

  await handles.nth(0).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(editor).toBeVisible();
  expect(await routes()).toEqual(before);

  await handles.nth(0).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await eventually(async () => {
    expect(await routes()).toEqual([before[1], before[0], ...before.slice(2)]);
  });
  await expect(editor).toBeVisible();
});
