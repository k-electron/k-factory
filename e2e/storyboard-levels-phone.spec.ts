import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { editIssue } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { groundOf, shadowOf, token } from "./elevation.ts";
import { untilSheetRests } from "./sheet.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 647: levels that Storyboards 7 and 13 listed as gaps under #283 after it closed, read
 * from the app (design language 1.5). Start an Idea's Flow list floats at `shadow-floating` on
 * the raised face (Storyboard 7, step 3). Settle with GitHub's status line is a page notice, flat
 * and unshaded (step 1), and the note in the sheet is flat, each value in a `shade-inset` well
 * (step 2). The sheets, Home's cards and a Session's foot are held by ticket 351's spec. Light
 * and dark.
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

const clear = "rgba(0, 0, 0, 0)";

/** Storyboard 13's world: the board's notes and the Issue's body changed apart, so one wasn't applied. */
async function notApplied(page: Page) {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const dark = await world.idea(alpha, "Dark mode");
  await world.move(dark, "Spec", "Grill");
  await world.synced();
  await world.sessionOf(dark);
  const issue = Number(
    (await h.state()).ideas.find((each) => each.id === dark)?.issue?.slice(1),
  );
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  writeFileSync(join(h.project, "gh-silent"), "");
  await h.api("PATCH", `/api/ideas/${dark}`, { notes: "Follow the system setting" });
  editIssue(h.project, issue, (each) => {
    each.body = "## Spec";
  });
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  rmSync(join(h.project, "gh-silent"), { force: true });
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  await page.goto(`${h.base}/w/${alpha}`);
}

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, Start's Flow list floats on the raised face`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const world = worldOf(h);
    await world.idea(await world.workspace("alpha"), "Offline drafts");
    await world.synced();
    await page.goto(`${h.base}/w/${(await h.state()).workspaces[0]?.id}`);
    await page.getByRole("button", { name: "Offline drafts" }).click();
    await untilSheetRests(page);
    await page.getByRole("combobox", { name: "Flow" }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    const list = page.locator('[data-slot="combobox-content"]');
    await expect
      .poll(() => shadowOf(list))
      .toBe(await token(page, "box-shadow", "var(--elevation-floating)"));
    expect(await groundOf(list)).toBe(
      await token(page, "background-color", "var(--shade-raised)"),
    );
  });

  test(`in ${scheme}, what wasn't applied shows on a flat line and a flat note, its values in wells`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await notApplied(page);
    // Step 1: the status line is a page notice under the TopBar, flat and unshaded.
    const link = page.getByRole("link", { name: "Dark mode" });
    const line = link.locator("xpath=ancestor::p[1]");
    expect(await shadowOf(line)).toBe("none");
    expect(await groundOf(line)).toBe(clear);
    // Step 2: in the sheet the note is flat, and each value stands in a well.
    await link.click();
    await untilSheetRests(page);
    const sheet = page.getByRole("dialog");
    const note = sheet
      .locator('[data-slot="alert"]')
      .filter({ hasText: "wasn't applied" });
    expect(await shadowOf(note)).toBe("none");
    const inset = await token(page, "background-color", "var(--shade-inset)");
    for (const value of ["Follow the system setting", "## Spec"]) {
      const well = note.getByText(value, { exact: true });
      expect(await groundOf(well)).toBe(inset);
    }
  });
}
