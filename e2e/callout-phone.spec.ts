import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { callout, expectCalloutAt, placeAgainst } from "./callout.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 205: a failed action is a Callout, situational feedback set apart from the page
 * (design language §3.10). It floats at its control and pushes nothing, moves only by transform
 * and opacity, and stays until the action works, its field is edited, or the Owner dismisses it.
 */
let h: Harness;
let workspaceId: string;
const WHY = "The database is busy";

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  workspaceId = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
});

test.afterEach(async () => {
  await h.close();
});

/** Makes the Idea's saves fail until the returned function is called. */
async function savesFail(page: Page) {
  const path = /\/api\/ideas\/[^/]+$/;
  await page.route(path, (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: WHY }),
        })
      : route.fallback(),
  );
  return () => page.unroute(path);
}

async function openIdea(page: Page) {
  await h.api("POST", `/api/workspaces/${workspaceId}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  // Let the sheet finish opening, so only the Callout's own motion is measured.
  await page.waitForTimeout(500);
  return sheet;
}

/** Fails a save of the Title, by typing into it and leaving it. */
async function failTitle(page: Page, typed = "Dark mode, everywhere") {
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Title").fill(typed);
  await sheet.getByLabel("Notes").focus();
  return expectCalloutAt(page, sheet.getByLabel("Title"), WHY);
}

test("showing and dismissing a Callout shifts nothing and moves only transform and opacity", async ({
  page,
}) => {
  await openIdea(page);
  await savesFail(page);
  const before = (await recorded(page)).length;
  const shown = await shiftDuring(page, async () => {
    await failTitle(page);
  });
  expect(shown).toBeLessThan(0.001);
  const gone = await shiftDuring(page, async () => {
    await callout(page, WHY).getByRole("button", { name: "Dismiss" }).click();
    await expect(callout(page, WHY)).toBeHidden();
  });
  expect(gone).toBeLessThan(0.001);
  const motion = (await recorded(page)).slice(before);
  const own = motion.filter((each) => each.on === "popover-content");
  expect(own.length).toBeGreaterThanOrEqual(2);
  // Moving focus from Title to Notes, which saves the Title, fades their focus rings: that is
  // the test's own step, not the Callout's.
  const focusRings = (each: (typeof motion)[number]) =>
    (each.on === "input" || each.on === "textarea") &&
    each.properties.every((property) => property === "box-shadow");
  expect(outsideTheRule(motion.filter((each) => !focusRings(each)))).toEqual([]);
  // It leaves with a fade.
  expect(own.at(-1)?.properties).toEqual(["opacity"]);
});

test("under reduced motion a Callout only fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openIdea(page);
  await savesFail(page);
  const before = (await recorded(page)).length;
  await failTitle(page);
  await page.keyboard.press("Escape");
  await expect(callout(page, WHY)).toBeHidden();
  const own = (await recorded(page))
    .slice(before)
    .filter((each) => each.on === "popover-content");
  expect(own.length).toBeGreaterThanOrEqual(2);
  for (const each of own) expect(each.properties).toEqual(["opacity"]);
});

test("a tap elsewhere leaves a Callout; editing its field or Escape closes it", async ({
  page,
}) => {
  const sheet = await openIdea(page);
  await savesFail(page);
  await failTitle(page);
  await sheet.getByRole("heading", { name: "Dark mode" }).click();
  await page.waitForTimeout(400);
  await expect(callout(page, WHY)).toBeVisible();

  await sheet.getByLabel("Title").press("End");
  await sheet.getByLabel("Title").pressSequentially("!");
  await expect(callout(page, WHY)).toBeHidden();

  await failTitle(page, "Dark mode, again");
  await page.keyboard.press("Escape");
  await expect(callout(page, WHY)).toBeHidden();
  // Escape took only the Callout: the sheet is still open.
  await expect(sheet).toBeVisible();
});

test("a retry that works closes the Callout", async ({ page }) => {
  const sheet = await openIdea(page);
  const recover = await savesFail(page);
  await failTitle(page);
  await recover();
  await sheet.getByLabel("Title").focus();
  await sheet.getByLabel("Notes").focus();
  await expect(callout(page, WHY)).toBeHidden();
  await expect
    .poll(async () => (await h.state()).ideas[0]?.title)
    .toBe("Dark mode, everywhere");
});

test("near the bottom of the screen a Callout opens above its control", async ({
  page,
}) => {
  // A short screen, as with the keyboard up, so the sheet scrolls and Issue can sit at its
  // foot: a queued Idea's sheet is short since its Flows are one picker (ticket 253), and its
  // Issue sits under its fields, behind its row's Change (ticket 256).
  await page.setViewportSize({ width: 412, height: 560 });
  const sheet = await openIdea(page);
  await savesFail(page);
  await sheet.getByRole("button", { name: "Change the Issue" }).click();
  const issue = sheet.getByLabel("Issue", { exact: true });
  await issue.evaluate((field) => field.scrollIntoView({ block: "end" }));
  await issue.fill("owner/repo#7");
  // Leaving the field saves it; a blur doesn't scroll, so it stays at the bottom.
  await issue.evaluate((field) => (field as HTMLElement).blur());
  const shown = await expectCalloutAt(page, issue, WHY);
  await expect.poll(() => placeAgainst(shown, issue)).toBe("above");
});
