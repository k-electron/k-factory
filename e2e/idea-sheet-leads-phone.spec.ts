import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 454 (#179, Storyboards 2 and 5): the Idea sheet leads with its latest Session's row,
 * its latest reply and Read more, with the Session's controls on that row and nowhere else.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the Idea's sheet from its Session's page, by Up, as the Owner does after a look. */
async function upToSheet(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

/** Whether `target` sits inside the first screen, top to bottom. */
async function inFirstScreen(page: Page, target: Locator): Promise<boolean> {
  const box = await target.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  return box !== null && box.y >= 0 && box.y + box.height <= height;
}

test("the sheet leads with the latest reply, and Read more opens the Reading view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/transcript basic");
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript");

  const sheet = await upToSheet(page);
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  await expect(row).toContainText("Running");
  await expect(row).toContainText("Session at Grill");
  await expect(row).toContainText("The second list is tidy too.");

  // The Session's row comes before the Routes and the fields.
  const top = async (each: Locator) => (await each.boundingBox())?.y ?? 0;
  const firstRoute = sheet.getByRole("group", { name: "Routes" });
  expect(await top(row)).toBeLessThan(await top(firstRoute));
  expect(await top(row)).toBeLessThan(await top(sheet.getByLabel("Title")));

  // Storyboard 5's first screen: the evidence and the verdict, on a 390 x 844 phone.
  const readMore = row.getByRole("link", { name: "Read more" });
  expect(await inFirstScreen(page, readMore)).toBe(true);
  expect(await inFirstScreen(page, firstRoute.getByRole("button").first())).toBe(true);

  await readMore.click();
  await expect(page).toHaveURL(new RegExp(`/s/${sessionId}\\?view=reading$`));
  await expect(page.getByRole("region", { name: "Reading view" })).toContainText(
    "The second list is tidy too.",
  );
});

test("the latest Session's controls are on its row, and History keeps the record", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const sheet = await upToSheet(page);
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  await expect(row).toContainText("No reply yet.");

  // One way to the Session, on its row: History and "open a Session" no longer offer one.
  const history = sheet.getByRole("region", { name: "History" });
  await expect(history.getByRole("button")).toHaveCount(0);
  await expect(
    sheet.getByRole("region", { name: "Open a Session" }).getByRole("button", {
      name: "Terminal",
    }),
  ).toHaveCount(0);

  await row.getByRole("button", { name: "Open Session" }).click();
  await expect(page).toHaveURL(new RegExp(`/s/${sessionId}`));
  const again = await upToSheet(page);
  const stop = again
    .getByRole("region", { name: "Session", exact: true })
    .getByRole("button", { name: "Close Session" });
  await stop.click();
  await expect(again.getByRole("region", { name: "Session", exact: true })).toContainText(
    /Closed|Stopped/,
  );
});
