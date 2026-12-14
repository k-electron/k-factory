import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 257 (Storyboards 2, 6, 8 and 11): the Idea sheet has one default Button, and opening a
 * Session by hand, with a chosen Session policy, folds away under "Open a Session at {Stage}…",
 * which this Device keeps open once opened. Recover shows once the Idea has had a Session.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the Idea's sheet from its Session's page, by Up. */
async function upToSheet(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

/** Every default Button that shows in `within`. */
const defaults = (within: Locator) =>
  within.locator('[data-slot="button"][data-variant="default"]:visible');

test("with the turn handed back, the first Route is the sheet's one default, and the manual open is folded", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const sheet = await upToSheet(page);
  await expect(sheet.getByRole("region", { name: "Session", exact: true })).toContainText(
    "Your turn",
  );

  await expect(defaults(sheet)).toHaveCount(1);
  await expect(
    sheet.getByRole("group", { name: "Routes" }).locator('[data-variant="default"]'),
  ).toHaveCount(1);

  const fold = sheet.getByRole("button", { name: "Open a Session at Grill…" });
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(sheet.getByRole("radio", { name: "Fresh" })).toBeHidden();
  await expect(
    sheet.getByRole("button", { name: /Start Session|Type into Session/ }),
  ).toBeHidden();
});

test("opening the fold shows the policy and an outline Start Session, which opens a Session; the Device keeps it open", async ({
  page,
}) => {
  const first = await openGrillSession(h, page);
  const sheet = await upToSheet(page);
  await sheet.getByRole("button", { name: "Open a Session at Grill…" }).click();
  await sheet.getByRole("radio", { name: "Fresh" }).click();
  const start = sheet.getByRole("button", { name: "Start Session" });
  await expect(start).toBeVisible();
  await expect(start).toHaveAttribute("data-variant", "outline");
  await expect(defaults(sheet)).toHaveCount(1);

  await start.click();
  await expect(page).toHaveURL(/\/s\//);
  expect(new URL(page.url()).pathname).not.toContain(first);

  // Back on the sheet, the fold is still open on this Device.
  const again = await upToSheet(page);
  await expect(
    again.getByRole("button", { name: "Open a Session at Grill…" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(again.getByRole("radio", { name: "Continue" })).toBeVisible();
});

test("an Idea that has had a Session shows Recover; a queued one that never had one doesn't", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const sheet = await upToSheet(page);
  await expect(sheet.getByRole("button", { name: "Recover" })).toBeVisible();

  const workspaceId = new URL(page.url()).pathname.split("/")[2];
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Never started" });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Never started", exact: true }).click();
  const queued = page.getByRole("dialog", { name: "Never started" });
  await expect(queued.getByRole("button", { name: "Delete Idea" })).toBeVisible();
  await expect(queued.getByRole("button", { name: "Recover" })).toHaveCount(0);
});

test("a Closed Session's row offers Carry on, outline, which carries on its conversation (Storyboard 11, step 3)", async ({
  page,
}) => {
  const first = await openGrillSession(h, page);
  const sheet = await upToSheet(page);
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  await row.getByRole("button", { name: "Close Session" }).click();
  await expect(row).toContainText("Closed");
  const carryOn = row.getByRole("button", { name: "Carry on" });
  await expect(carryOn).toHaveAttribute("data-variant", "outline");
  await carryOn.click();
  await expect(page).toHaveURL(/\/s\//);
  expect(new URL(page.url()).pathname).not.toContain(first);
  // The sheet stays in history under the new Session, as the row's other Carry on leaves it.
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeVisible();
});
