/**
 * Ticket 186: on a fine pointer, single keys do the frequent jobs, each beside its visible
 * control. U goes up, N opens the next thing that needs the Owner, V switches a Session's view
 * and C captures an Idea. Typing in a field or in the terminal never triggers one. Settings
 * lists them. On a phone's coarse pointer there are none.
 */
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { alphaAndBeta } from "./storyboard-world.ts";

let h: Harness;

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const desk = (name: string) => name === "desktop";

test("N on Home opens the Waiting Session; there U goes up, V switches the view, and C captures", async ({
  page,
}, info) => {
  test.skip(!desk(info.project.name), "Keys are for a fine pointer");
  const session = await alphaAndBeta(h);
  await page.goto(h.base);
  await expect(page.getByRole("list", { name: "Needs you" })).toBeVisible();
  await page.keyboard.press("n");
  await expect(page).toHaveURL(new RegExp(`/s/${session}`));
  await expect(
    page.getByRole("heading", { name: "Share sheet", level: 1 }),
  ).toBeVisible();

  // Out of the terminal, so the page has the keys.
  await page.getByRole("heading", { name: "Share sheet", level: 1 }).click();
  const view = page.getByRole("radiogroup", { name: "View" });
  const reading = view.getByRole("radio", { name: "Reading" });
  const before = await reading.getAttribute("aria-checked");
  await page.keyboard.press("v");
  await expect(reading).not.toHaveAttribute("aria-checked", before ?? "");
  await page.getByRole("heading", { name: "Share sheet", level: 1 }).click();
  await page.keyboard.press("v");
  await expect(reading).toHaveAttribute("aria-checked", before ?? "");

  await page.getByRole("heading", { name: "Share sheet", level: 1 }).click();
  await page.keyboard.press("c");
  const capture = page.getByRole("dialog", { name: "Add an Idea" });
  await expect(capture).toBeVisible();
  // In the capture's field, the letters are typed, not taken.
  await page.keyboard.type("nuvc");
  await expect(capture.getByRole("textbox", { name: "New Idea" })).toHaveValue("nuvc");
  await page.keyboard.press("Escape");
  await expect(capture).toBeHidden();

  // The Up arrow's place: the Idea's sheet over its board.
  await page.getByRole("heading", { name: "Share sheet", level: 1 }).click();
  await page.keyboard.press("u");
  await expect(page).toHaveURL(/\/w\//);
  await expect(page.getByRole("dialog", { name: "Share sheet" })).toBeVisible();
});

test("letters typed into the terminal go to Claude Code, never to a shortcut", async ({
  page,
}, info) => {
  test.skip(!desk(info.project.name), "Keys are for a fine pointer");
  const session = await alphaAndBeta(h);
  await page.goto(`${h.base}/s/${session}?view=terminal`);
  const terminal = page.locator(".xterm");
  await expect(terminal).toBeVisible();
  await terminal.click();
  await page.keyboard.type("unvc");
  await expect.poll(() => h.screen(session)).toContain("unvc");
  await expect(page).toHaveURL(new RegExp(`/s/${session}\\?view=terminal`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Settings lists the keys on a fine pointer", async ({ page }, info) => {
  test.skip(!desk(info.project.name), "Keys are for a fine pointer");
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const keyboard = page.getByRole("region", { name: "Keyboard" });
  await expect(keyboard).toBeVisible();
  for (const key of ["U", "N", "V", "C", "Enter"])
    await expect(keyboard.getByText(key, { exact: true })).toBeVisible();
  // Each key is on its visible control too, for a screen reader.
  await page.goto(`${h.base}/settings?tab=pipeline`);
  await expect(page.getByRole("button", { name: "Up" })).toHaveAttribute(
    "aria-keyshortcuts",
    "U",
  );
});

test("on a phone's coarse pointer, the letters do nothing and Settings lists no keys", async ({
  page,
}, info) => {
  test.skip(desk(info.project.name), "A phone's check");
  await alphaAndBeta(h);
  await page.goto(h.base);
  await expect(page.getByRole("list", { name: "Needs you" })).toBeVisible();
  await page.keyboard.press("n");
  await page.keyboard.press("c");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(`${h.base}/`);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await expect(page.getByRole("region", { name: "Appearance" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Keyboard" })).toHaveCount(0);
});
