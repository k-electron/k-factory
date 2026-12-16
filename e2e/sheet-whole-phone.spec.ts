import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 191 (design language 1.6, Storyboards 9, 12, 15 and 16): a phone's sheet stays whole.
 * It opens at a fixed height and scrolls inside, so its top edge never moves as its content
 * changes, an error in it included; closing, it keeps its content and its height until it is
 * gone, so it slides away whole.
 */
let h: Harness;
let workspaceId: string;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  workspaceId = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
});

test.afterEach(async () => {
  await h.close();
});

const popup = (page: Page) => page.locator('[data-slot="drawer-popup"]');

async function openIdea(
  page: Page,
  title = "Dark mode",
  { hadSession = false } = {},
): Promise<Locator> {
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${workspaceId}/ideas`, { title })
  ).body.id;
  if (hadSession) {
    // Recover shows once the Idea has had a Session (ticket 257).
    const grill = (await h.state()).stages.find((s) => s.name === "Grill");
    await h.api("POST", `/api/ideas/${idea}/moves`, { to: grill?.id });
  }
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: title, exact: true }).click();
  await untilSheetRests(page);
  return page.getByRole("dialog");
}

/** The sheet's height and whether its title shows, on every frame until it has gone. */
async function framesUntilGone(page: Page, act: () => Promise<void>) {
  await popup(page).evaluate((sheet) => {
    const frames: { height: number; titled: boolean }[] = [];
    Object.assign(window, { sheetFrames: frames });
    const note = () => {
      if (!sheet.isConnected) return;
      frames.push({
        height: sheet.getBoundingClientRect().height,
        titled: (sheet.textContent ?? "").includes("Dark mode"),
      });
      requestAnimationFrame(note);
    };
    note();
  });
  await act();
  await expect(popup(page)).toHaveCount(0);
  return page.evaluate(
    () =>
      (window as unknown as { sheetFrames: { height: number; titled: boolean }[] })
        .sheetFrames,
  );
}

test("the Idea sheet keeps its height and its content on every frame of its close", async ({
  page,
}) => {
  await openIdea(page);
  const frames = await framesUntilGone(page, () =>
    page.getByRole("button", { name: "Close", exact: true }).click(),
  );
  expect(frames.length).toBeGreaterThan(5);
  const first = frames[0]?.height ?? 0;
  expect(frames.filter((frame) => Math.abs(frame.height - first) > 0.5)).toEqual([]);
  expect(frames.filter((frame) => !frame.titled)).toEqual([]);
});

test("the Idea sheet slides away even when the browser lists no slide as its close starts", async ({
  page,
}) => {
  await openIdea(page);
  // WebKit sometimes lists no running slide just as the close starts, and the sheet vanished at
  // once (issue 735). Chromium always lists it, so this hides the browser's own transitions.
  await popup(page).evaluate((sheet) => {
    const list = sheet.getAnimations.bind(sheet);
    sheet.getAnimations = (options) =>
      list(options).filter((each) => !(each instanceof CSSTransition));
  });
  const frames = await framesUntilGone(page, () =>
    page.getByRole("button", { name: "Close", exact: true }).click(),
  );
  expect(frames.length).toBeGreaterThan(5);
  const first = frames[0]?.height ?? 0;
  expect(frames.filter((frame) => Math.abs(frame.height - first) > 0.5)).toEqual([]);
  expect(frames.filter((frame) => !frame.titled)).toEqual([]);
});

test("the sheet keeps its height as it switches to Recover and back", async ({
  page,
}) => {
  const sheet = await openIdea(page, "Dark mode", { hadSession: true });
  const top = async () => (await popup(page).boundingBox())?.y;
  const before = await top();
  await sheet.getByRole("button", { name: "Recover" }).click();
  await expect(sheet.getByRole("heading", { name: "Recover" })).toBeVisible();
  await untilSheetRests(page);
  expect(await top()).toBe(before);
  await page.goBack();
  await expect(sheet.getByRole("button", { name: "Recover" })).toBeVisible();
  await untilSheetRests(page);
  expect(await top()).toBe(before);
});

test("an error in the sheet doesn't move its top edge", async ({ page }) => {
  const sheet = await openIdea(page);
  const before = (await popup(page).boundingBox())?.y;
  await page.route(/\/api\/ideas\/[^/]+\/moves$/, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "GitHub didn't answer" }),
        })
      : route.fallback(),
  );
  await sheet.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Grill" }).click();
  await expect(page.locator("[data-callout]")).toContainText("GitHub didn't answer");
  expect((await popup(page).boundingBox())?.y).toBe(before);
});
