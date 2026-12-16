import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Issue 547: closing an Idea's sheet goes Back, and the browser tells that Back's popstate a
 * moment later, WebKit's later than Chromium's. A tap the Owner makes in that moment, as on the
 * next chip, must not be undone by the late Back, and a second close of the same sheet must not
 * go Back a second time, off the board. Both taps here land in one task, before the Back is told,
 * so the race is the same on every engine and every run.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with two Ideas in its queue, its board opened from Home. */
async function boardFromHome(page: Page): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  for (const title of ["Dark mode", "Search"])
    await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title });
  await page.goto(h.base);
  await page.locator("[data-slot=workspace-card]").getByRole("button").first().click();
  await expect(page).toHaveURL(new RegExp(`/w/${ws.body.id}$`));
  return ws.body.id;
}

/** Opens Search's sheet from its chip and waits until it is up. */
async function openSearch(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Move to: moves the Idea" }),
  ).toBeVisible();
}

test("a chip tapped just after Close opens its Idea's sheet", async ({ page }) => {
  const workspaceId = await boardFromHome(page);
  const chip = await page
    .getByRole("button", { name: "Dark mode", exact: true })
    .elementHandle();
  await openSearch(page);
  const close = await page
    .getByRole("button", { name: "Close", exact: true })
    .elementHandle();

  await page.evaluate(
    ([closeButton, darkMode]) => {
      (closeButton as HTMLElement).click();
      (darkMode as HTMLElement).click();
    },
    [close, chip],
  );

  await expect(page.getByRole("dialog", { name: "Dark mode" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}/i/`));
  // One Back closes it to the board, with Search's closed sheet left nowhere in history.
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}$`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Close pressed twice before its Back lands leaves the board showing", async ({
  page,
}) => {
  const workspaceId = await boardFromHome(page);
  await openSearch(page);
  const close = await page
    .getByRole("button", { name: "Close", exact: true })
    .elementHandle();

  await page.evaluate((closeButton) => {
    (closeButton as HTMLElement).click();
    (closeButton as HTMLElement).click();
  }, close);

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}$`));
  await expect(page.getByRole("button", { name: "Search", exact: true })).toBeVisible();
});

test("a chip under the closing sheet takes a tap while the sheet slides away (issue 553)", async ({
  page,
}) => {
  // WebKit on a busy phone can list no running slide just after the sheet appears (issue 707),
  // so the test plays that here on every engine: the sheet's first 100 ms list none.
  await page.addInitScript(() => {
    const list = Element.prototype.getAnimations;
    const born = new WeakMap<Element, number>();
    Element.prototype.getAnimations = function (options) {
      if (this.getAttribute("data-slot") === "drawer-popup") {
        if (!born.has(this)) born.set(this, performance.now());
        if (performance.now() - (born.get(this) ?? 0) < 100) return [];
      }
      return list.call(this, options);
    };
  });
  await boardFromHome(page);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  const box = await chip.boundingBox();
  if (!box) throw new Error("Dark mode's chip has no box");
  await openSearch(page);
  // The sheet covers the chip while it is up, so the chip can be reached only as the sheet goes.
  const popup = page.locator("[data-slot=drawer-popup]");
  // The sheet says it rests only once it has arrived, however late its slide is listed.
  await expect(popup).toHaveAttribute("data-rested", "");
  const sheet = await popup.boundingBox();
  expect(sheet && sheet.y < box.y + box.height / 2).toBe(true);

  await page.getByRole("button", { name: "Close", exact: true }).tap();
  // The Owner's next tap, at once, as a thumb lands while the sheet is still sliding down.
  await expect(popup).toHaveAttribute("data-ending-style", "");
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

  await expect(page.getByRole("dialog", { name: "Dark mode" })).toBeVisible();
});
