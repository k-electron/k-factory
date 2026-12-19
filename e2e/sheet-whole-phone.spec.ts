import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openIdeaSheet, seedIdea, untilSheetRests } from "./sheet.ts";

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
  // Recover shows once the Idea has had a Session (ticket 257).
  await seedIdea(h, { title, workspaceId, at: hadSession ? "Grill" : undefined });
  return openIdeaSheet(page, h, workspaceId, title);
}

/**
 * The sheet's height and whether its title shows on every frame until it has gone, and how long
 * it stayed from the start of its close until it left the page. A frame count would hang on the
 * browser's frame rate, which drops on a loaded WebKit runner, so the close is judged by its time
 * (ticket 829 made it 200 ms). That time is read from the page itself, not from the last frame
 * drawn: WebKit can draw no frame for the whole slide while it carries on, and the sheet then
 * read as gone at once though it left on time.
 */
async function framesUntilGone(page: Page, act: () => Promise<void>) {
  await popup(page).evaluate((sheet) => {
    const frames: { height: number; titled: boolean; at: number }[] = [];
    const close = { began: 0, gone: 0 };
    Object.assign(window, { sheetFrames: frames, sheetClose: close });
    const note = () => {
      if (!sheet.isConnected) return;
      frames.push({
        height: sheet.getBoundingClientRect().height,
        titled: (sheet.textContent ?? "").includes("Dark mode"),
        at: performance.now(),
      });
      requestAnimationFrame(note);
    };
    note();
    new MutationObserver((_, observer) => {
      if (!sheet.hasAttribute("data-ending-style")) return;
      close.began = performance.now();
      observer.disconnect();
    }).observe(sheet, { attributes: true, attributeFilter: ["data-ending-style"] });
    new MutationObserver((_, observer) => {
      if (sheet.isConnected) return;
      close.gone = performance.now();
      observer.disconnect();
    }).observe(document.body, { childList: true, subtree: true });
  });
  await act();
  await expect(popup(page)).toHaveCount(0);
  const { frames, close } = await page.evaluate(() => {
    const seen = window as unknown as {
      sheetFrames: { height: number; titled: boolean; at: number }[];
      sheetClose: { began: number; gone: number };
    };
    return { frames: seen.sheetFrames, close: seen.sheetClose };
  });
  expect(close.began).toBeGreaterThan(0);
  return { frames, stayed: close.gone - close.began };
}

test("the Idea sheet keeps its height and its content on every frame of its close", async ({
  page,
}) => {
  await openIdea(page);
  const { frames, stayed } = await framesUntilGone(page, () =>
    page.getByRole("button", { name: "Close", exact: true }).click(),
  );
  // It slides for the close's 200 ms, not gone at once.
  expect(stayed).toBeGreaterThan(120);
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
  const { frames, stayed } = await framesUntilGone(page, () =>
    page.getByRole("button", { name: "Close", exact: true }).click(),
  );
  // It slides for the close's 200 ms, not gone at once.
  expect(stayed).toBeGreaterThan(120);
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
