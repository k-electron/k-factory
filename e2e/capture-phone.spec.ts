import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";
import { hostNotice } from "./host.ts";
import {
  seedWorkspace,
  untilListCloses,
  untilListOpens,
  untilSheetRests,
} from "./sheet.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 432 (Storyboard 20, steps 1 to 3): from Home, the TopBar's Add Idea opens a Dialog
 * that adds an Idea to the picked Workspace's Idea queue, and the Owner stays on Home. The
 * Select opens on the Workspace this Device last added to; the words typed are never lost: not
 * by closing, switching the Select, a failed add or a lost Host.
 */
let h: Harness;
let alpha: string;
let beta: string;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  alpha = await workspace("alpha");
  beta = await workspace("beta");
});

test.afterEach(async () => {
  await h.close();
});

async function workspace(name: string): Promise<string> {
  const folder = name === "alpha" ? h.project : join(h.root, "projects", name);
  mkdirSync(folder, { recursive: true });
  return (await seedWorkspace(h, folder)).id;
}

const capture = (page: Page) => page.getByRole("dialog", { name: "Add an Idea" });
const field = (page: Page) => capture(page).getByRole("textbox", { name: "New Idea" });
const select = (page: Page) => capture(page).getByRole("combobox", { name: "Workspace" });

async function openCapture(page: Page) {
  await page.getByRole("button", { name: "Add Idea", exact: true }).click();
  await expect(capture(page)).toBeVisible();
}

/** Picks a Workspace as a finger would: each tap once what it lands on has come to rest (issue 733). */
async function pick(page: Page, name: string) {
  await untilSheetRests(page);
  await select(page).click();
  const option = page.getByRole("option", { name, exact: true });
  await expect(option).toBeVisible();
  await untilListOpens(page);
  await option.click();
  await untilListCloses(page);
  await untilSheetRests(page);
}

/** The titles of a Workspace's Ideas in its Idea queue, as the Host holds them. */
async function queueOf(workspaceId: string): Promise<string[]> {
  const { ideas } = await h.state();
  return ideas
    .filter((idea) => idea.workspaceId === workspaceId && idea.stageId === null)
    .map((idea) => idea.title);
}

test("from Home, Add Idea and Enter put the Idea in the picked Workspace's queue, and Home stays", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  await openCapture(page);
  await expect(field(page)).toBeFocused();
  // Nothing added on this Device yet: the first Workspace card.
  await expect(select(page)).toHaveText("alpha");
  await pick(page, "beta");
  await field(page).fill("Stream the export");
  await field(page).press("Enter");

  // The Host first, then the capture: if this fails once more on WebKit, which check fails says
  // whether the add never went or went and the capture lost its list (ticket 733).
  await expect.poll(() => queueOf(beta)).toEqual(["Stream the export"]);
  await expect(capture(page).getByRole("status")).toHaveText(
    "Added to beta's Idea queue",
  );
  const chip = capture(page).getByRole("button", {
    name: "Stream the export",
    exact: true,
  });
  await expect(chip).toBeVisible();
  await expect(field(page)).toHaveValue("");
  await expect(field(page)).toBeFocused();
  await expect.poll(() => queueOf(beta)).toEqual(["Stream the export"]);
  expect(await queueOf(alpha)).toEqual([]);

  // A second thought joins the list above the first.
  await field(page).fill("Price alerts");
  await capture(page).getByRole("button", { name: "Add Idea", exact: true }).click();
  await expect(
    capture(page).getByRole("button", { name: "Price alerts", exact: true }),
  ).toBeVisible();
  const added = capture(page).getByRole("list", { name: "Added" }).getByRole("listitem");
  await expect(added).toHaveCount(2);
  await expect(added.first()).toContainText("Price alerts");
  await expect(added.first()).toContainText("beta");

  await capture(page).getByRole("button", { name: "Done", exact: true }).click();
  await expect(capture(page)).toBeHidden();
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.getByRole("heading", { name: "k-factory", level: 1 })).toBeVisible();
});

test("the Select opens on the Workspace this Device last added to, from a board too", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${beta}`);
  await page.getByLabel("New Idea").fill("Offline drafts");
  await page.getByLabel("New Idea").press("Enter");
  await expect(
    page.getByRole("button", { name: "Offline drafts", exact: true }),
  ).toBeVisible();

  await page.goto(`${h.base}/`);
  await openCapture(page);
  await expect(select(page)).toHaveText("beta");
});

test("Back closes the capture with Home as it was, and the words wait as the draft", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  await openCapture(page);
  await field(page).fill("Half a thought");
  await page.goBack();
  await expect(capture(page)).toBeHidden();
  expect(new URL(page.url()).pathname).toBe("/");

  await page.reload();
  await openCapture(page);
  await expect(field(page)).toHaveValue("Half a thought");
});

test("words typed go with the Select to the picked Workspace", async ({ page }) => {
  await page.goto(`${h.base}/`);
  await openCapture(page);
  await field(page).fill("Keyboard shortcuts");
  await pick(page, "beta");
  await expect(field(page)).toHaveValue("Keyboard shortcuts");
  await page.keyboard.press("Escape");
  await expect(capture(page)).toBeHidden();

  await page.goto(`${h.base}/w/${beta}`);
  await expect(page.getByLabel("New Idea")).toHaveValue("Keyboard shortcuts");
  await page.goto(`${h.base}/w/${alpha}`);
  await expect(page.getByLabel("New Idea")).toHaveValue("");
});

test("an added chip opens its Idea's sheet, and Back from it comes Home without the capture", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  await openCapture(page);
  await field(page).fill("Dark mode");
  await field(page).press("Enter");
  await capture(page).getByRole("button", { name: "Dark mode", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Dark mode" })).toBeVisible();
  expect(new URL(page.url()).pathname).toMatch(new RegExp(`^/w/${alpha}/i/`));

  await page.goBack();
  await expect(page.getByRole("heading", { name: "k-factory", level: 1 })).toBeVisible();
  await expect(capture(page)).toBeHidden();
});

test("while the Host is lost the capture keeps the words, and Add Idea waits for it", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  await expect(page.getByRole("button", { name: "Add Idea", exact: true })).toBeVisible();
  const start = await h.down();
  await expect(hostNotice(page)).toBeVisible();
  await openCapture(page);
  await field(page).fill("Faster sync");
  const add = capture(page).getByRole("button", { name: "Add Idea", exact: true });
  await expect(add).toBeDisabled();
  await expect(add).toHaveAccessibleDescription(/waits for the Host/i);
  await field(page).press("Enter");
  await expect(field(page)).toHaveValue("Faster sync");

  // Nothing is sent by itself once the Host is back: the Owner adds it.
  await start();
  await expect(hostNotice(page)).toBeHidden({ timeout: 10_000 });
  await expect(add).toBeEnabled();
  expect(await queueOf(alpha)).toEqual([]);
  await add.click();
  await expect.poll(() => queueOf(alpha)).toEqual(["Faster sync"]);
});

test("a failed add says why under the field and keeps the words", async ({ page }) => {
  await page.route(/\/api\/workspaces\/[^/]+\/ideas$/, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "The disk is full" }),
        })
      : route.fallback(),
  );
  await page.goto(`${h.base}/`);
  await openCapture(page);
  await field(page).fill("Faster sync");
  await field(page).press("Enter");
  await expectCalloutAt(page, field(page), "The disk is full");
  await expect(field(page)).toHaveValue("Faster sync");
  await expect(field(page)).toBeFocused();
});

test("with no Workspace, Home offers no Add Idea", async ({ page }) => {
  for (const id of [alpha, beta]) await h.api("DELETE", `/api/workspaces/${id}`);
  await page.goto(`${h.base}/`);
  await expect(page.getByText("No Workspaces yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Idea", exact: true })).toHaveCount(
    0,
  );
});

test("every control of the capture is a 44 px target on touch (design language 1.4)", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  const opener = page.getByRole("button", { name: "Add Idea", exact: true });
  expect(tapLength((await opener.boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );
  await openCapture(page);
  // Measured at rest: the Dialog zooms in from 95% as it opens.
  await capture(page).evaluate((dialog) =>
    Promise.all(dialog.getAnimations({ subtree: true }).map((each) => each.finished)),
  );
  for (const [name, control] of [
    ["New Idea", field(page)],
    ["Workspace", select(page)],
    ["Done", capture(page).getByRole("button", { name: "Done", exact: true })],
    ["Add Idea", capture(page).getByRole("button", { name: "Add Idea", exact: true })],
  ] as const)
    expect(tapLength((await control.boundingBox())?.height), name).toBeGreaterThanOrEqual(
      TAP_TARGET,
    );
});

test("a slow add shows Add Idea's Spinner after a second, the words kept until it lands", async ({
  page,
}) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/api\/workspaces\/[^/]+\/ideas$/, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    await route.fallback();
  });
  await page.goto(`${h.base}/`);
  await openCapture(page);
  await field(page).fill("Slow thought");
  await field(page).press("Enter");
  const add = capture(page).getByRole("button", { name: "Add Idea", exact: true });
  await expect(add).toBeDisabled();
  // Its name stays "Add Idea" while it spins; it says it is busy instead.
  await expect(add.locator(".animate-spin")).toBeVisible({ timeout: 3_000 });
  await expect(add).toHaveAttribute("aria-busy", "true");
  await expect(field(page)).toHaveValue("Slow thought");
  release();
  await expect(
    capture(page).getByRole("button", { name: "Slow thought", exact: true }),
  ).toBeVisible();
  await expect(field(page)).toHaveValue("");
});

test("/capture opens the capture over Home, and Done leaves Home at / with nothing behind", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${alpha}`);
  await page.goto(`${h.base}/capture`);
  await expect(capture(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
  expect(new URL(page.url()).pathname).toBe("/");

  await capture(page).getByRole("button", { name: "Done", exact: true }).click();
  await expect(capture(page)).toBeHidden();
  // Under the capture was Home (the modal hides it from the accessibility tree till then).
  await expect(page.getByRole("heading", { name: "k-factory", level: 1 })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  // Back from Home goes where the Owner was before the bookmark, never into the capture.
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${alpha}`);
});

test("/capture keeps the capture up through a reload", async ({ page }) => {
  await page.goto(`${h.base}/capture`);
  await field(page).fill("Half a thought");
  await page.reload();
  await expect(capture(page)).toBeVisible();
  await expect(field(page)).toHaveValue("Half a thought");
});

test("/capture with no Workspace opens Home's first run, with no capture", async ({
  page,
}) => {
  for (const id of [alpha, beta]) await h.api("DELETE", `/api/workspaces/${id}`);
  await page.goto(`${h.base}/capture`);
  await expect(page.getByText("No Workspaces yet")).toBeVisible();
  await expect(capture(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/");
});

test("words typed in the moment a Workspace is picked stay in the field, for that Workspace (issue 552)", async ({
  page,
}) => {
  await page.goto(`${h.base}/`);
  await openCapture(page);
  const input = await field(page).elementHandle();
  await select(page).click();
  const option = await page
    .getByRole("option", { name: "beta", exact: true })
    .elementHandle();

  // The pick and the first letters land in one task, before the pick has drawn, as a thumb that
  // goes straight back to the keyboard can on a busy phone.
  await page.evaluate(
    ([betaOption, newIdea]) => {
      (betaOption as HTMLElement).click();
      const text = newIdea as HTMLInputElement;
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      setValue?.call(text, "Stream the export");
      text.dispatchEvent(new Event("input", { bubbles: true }));
    },
    [option, input],
  );

  await expect(select(page)).toHaveText("beta");
  await expect(field(page)).toHaveValue("Stream the export");
  await field(page).press("Enter");
  await expect(capture(page).getByRole("status")).toHaveText(
    "Added to beta's Idea queue",
  );
  await expect.poll(() => queueOf(beta)).toEqual(["Stream the export"]);
});
