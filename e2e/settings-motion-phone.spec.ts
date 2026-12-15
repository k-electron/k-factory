import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { recorded, recordMotion, shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 192 (design language 1.6 rules 3, 4 and 6; Storyboards 16 and 17): Settings' lists
 * glide, its folds open smoothly, and a theme switch cross-fades the whole page in one View
 * Transition, with no part of it fading on its own. Chromium reports layout shifts; these run
 * there.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
  // Counts the View Transitions the page starts.
  await context.addInitScript(() => {
    const w = window as unknown as { __crossings: number };
    w.__crossings = 0;
    const start = Document.prototype.startViewTransition;
    if (!start) return;
    Document.prototype.startViewTransition = function (this: Document, update) {
      w.__crossings += 1;
      return start.call(this, update as never);
    } as typeof start;
  });
});

test.afterEach(async () => {
  await h.close();
});

const crossings = (page: Page) =>
  page.evaluate(() => (window as unknown as { __crossings: number }).__crossings);

/** The CSS transitions the page ran since it loaded: none may run on their own in a theme switch. */
async function transitionsRun(page: Page) {
  return (await recorded(page))
    .filter((each) => each.kind === "transition")
    .map((each) => `${each.properties.join(",")} on ${each.on}`);
}

/** The Stage editor of `name`, opened from Settings' list. */
async function editStage(page: Page, name: string) {
  await page.goto(`${h.base}/settings`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: new RegExp(`^${name} `) })
    .click();
  const editor = page.getByRole("dialog", { name });
  await expect(editor).toBeVisible();
  // The sheet's own slide is done before anything is measured.
  await untilSheetRests(page);
  return editor;
}

test("switching Appearance cross-fades the whole page in one View Transition, no part on its own", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const appearance = page.getByRole("radiogroup", { name: "Appearance" });
  await expect(appearance).toBeVisible();
  await page.waitForTimeout(500);
  const before = await crossings(page);
  const already = (await transitionsRun(page)).length;

  await appearance.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.waitForTimeout(600);

  expect(await crossings(page)).toBe(before + 1);
  // The Dark item's own hover and press colour is the control's; nothing else may fade alone.
  expect(
    (await transitionsRun(page)).slice(already).filter((each) => !each.includes("radio")),
  ).toEqual([]);
});

test("when the Device switches its colour scheme, the page cross-fades once, the terminal with it", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(800);
  const before = await crossings(page);
  const already = (await transitionsRun(page)).length;

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.waitForTimeout(600);

  expect(await crossings(page)).toBe(before + 1);
  expect((await transitionsRun(page)).slice(already)).toEqual([]);
});

test("moving a Stage shifts nothing: its row in the list glides to its new place", async ({
  page,
}) => {
  // A Stage on no Flow's line, which can go anywhere in the Pipeline.
  await h.api("POST", "/api/stages", { name: "Deploy" });
  const count = (await h.state()).stages.length;
  const editor = await editStage(page, "Deploy");
  const place = editor.getByRole("combobox", { name: "Place in the Pipeline" });
  await place.scrollIntoViewIfNeeded();
  await place.click();
  const first = page.getByRole("option", { name: "First", exact: true });
  const shift = await shiftDuring(page, () => first.click());
  await expect(editor).toContainText(`Stage 1 of ${count}`);
  expect(shift).toBeLessThan(0.001);
  const glides = (await recorded(page)).filter(
    (each) => each.kind === "script" && each.properties.includes("transform"),
  );
  expect(glides.length).toBeGreaterThan(0);
});

test("a Route moved, added and removed shifts nothing: rows glide and fade", async ({
  page,
}) => {
  const editor = await editStage(page, "Review");
  const routes = page.getByRole("list", { name: "Review Routes" }).getByRole("listitem");
  const count = await routes.count();
  expect(count).toBeGreaterThan(1);

  await routes
    .nth(1)
    .getByRole("button", { name: /^More for Route / })
    .click();
  const up = page.getByRole("menuitem", { name: "Move up" });
  const moved = await shiftDuring(page, () => up.click());
  expect(moved).toBeLessThan(0.001);

  await editor.getByRole("combobox", { name: "New Route goes to" }).click();
  await page.getByRole("option", { name: "Spec" }).click();
  await page.waitForTimeout(400);
  const added = await shiftDuring(page, () =>
    editor.getByRole("button", { name: "Add Route" }).click(),
  );
  await expect(routes).toHaveCount(count + 1);
  expect(added).toBeLessThan(0.001);

  await routes
    .nth(0)
    .getByRole("button", { name: /^More for Route / })
    .click();
  const remove = page.getByRole("menuitem", { name: "Remove Route" });
  const removed = await shiftDuring(page, () => remove.click());
  await expect(routes).toHaveCount(count);
  expect(removed).toBeLessThan(0.001);
});

test("picking Continue fades the Return Prompt in, and the fields below glide", async ({
  page,
}) => {
  const editor = await editStage(page, "Prototype");
  await expect(editor.getByLabel("Return Prompt")).toHaveCount(0);
  const shift = await shiftDuring(page, () =>
    editor.getByRole("radio", { name: "Continue" }).click(),
  );
  await expect(editor.getByLabel("Return Prompt")).toBeVisible();
  expect(shift).toBeLessThan(0.001);
  const fades = (await recorded(page)).filter(
    (each) => each.kind === "script" && each.properties.includes("opacity"),
  );
  expect(fades.length).toBeGreaterThan(0);
});

test("opening the Done fold fades its chips in and shifts nothing", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const retro = (await h.state()).stages.find((s) => s.name === "Retro");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: retro?.id });
  const finished = await h.api("POST", `/api/ideas/${idea.body.id}/finish`, {});
  expect(finished.status).toBeLessThan(300);
  await page.goto(`${h.base}/w/${ws.body.id}`);
  const done = page.getByRole("button", { name: /Done/ });
  await expect(done).toContainText("1");
  await page.waitForTimeout(1500);
  const already = (await recorded(page)).length;

  const shift = await shiftDuring(page, () => done.click());
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
  expect(shift).toBeLessThan(0.001);
  const fades = (await recorded(page))
    .slice(already)
    .filter((each) => each.properties.includes("opacity"));
  expect(fades.length).toBeGreaterThan(0);
});

test("opening a tool call's fold fades its content in", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/transcript tools");
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript");
  const reading = page.getByRole("radiogroup", { name: "View" }).getByRole("radio", {
    name: "Reading",
  });
  await reading.click();
  const bash = page
    .getByRole("region", { name: "Reading view" })
    .getByRole("button", { name: /^Bash git status/ });
  await expect(bash).toBeVisible();
  await page.waitForTimeout(800);
  const already = (await recorded(page)).length;

  await bash.click();
  await expect(page.getByText("nothing to commit")).toBeVisible();
  // The animation's start is told a frame later.
  await page.waitForTimeout(400);
  const fades = (await recorded(page))
    .slice(already)
    .filter((each) => each.kind === "animation" && each.properties.includes("opacity"));
  expect(fades.length).toBeGreaterThan(0);
});
