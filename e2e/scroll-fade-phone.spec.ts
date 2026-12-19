import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { folderShown, pickFolder } from "./folders.ts";
import { openIdeaSheet, seedIdea } from "./sheet.ts";

/**
 * Ticket 858 (design language 3.8): a long scroll area fades its foot, and the fade clears over
 * the last stretch of scroll; one that doesn't scroll has none. Under reduced motion the foot
 * stays faded, still. The fade's strength is the alpha of the mask's last stop,
 * `--scroll-fade-alpha`: 0 is faded, 1 is clear.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The fade's alpha, or NaN where the area has no fade. */
const alpha = (area: Locator) =>
  area.evaluate((el) => {
    const value = getComputedStyle(el).getPropertyValue("--scroll-fade-alpha").trim();
    return value === "" ? Number.NaN : Number(value);
  });

/** Scrolls `area` to `to` and lets the browser draw it twice. */
const scrollTo = (area: Locator, to: "top" | "end") =>
  area.evaluate(async (el, to) => {
    el.scrollTop = to === "top" ? 0 : el.scrollHeight;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, to);

const overflows = (area: Locator) =>
  area.evaluate((el) => el.scrollHeight > el.clientHeight + 40);

/** The Idea sheet on a short screen, so its body scrolls. */
async function longSheet(page: Page): Promise<Locator> {
  const screen = page.viewportSize();
  await page.setViewportSize({ width: screen?.width ?? 390, height: 480 });
  const { workspaceId } = await seedIdea(h, { at: "Grill" });
  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  const body = sheet.locator('[data-slot="sheet-scroll"]');
  expect(await overflows(body)).toBe(true);
  return body;
}

async function folders(page: Page): Promise<Locator> {
  await page.goto(h.base);
  await page
    .getByRole("button", { name: /Workspace$/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(folderShown(dialog)).toHaveText("Home");
  return dialog;
}

test("a long sheet's foot fades, and clears as its end scrolls in", async ({ page }) => {
  const body = await longSheet(page);
  await scrollTo(body, "top");
  await expect.poll(() => alpha(body)).toBe(0);
  expect(await body.evaluate((el) => getComputedStyle(el).maskImage)).toMatch(
    /linear-gradient/,
  );
  await scrollTo(body, "end");
  await expect.poll(() => alpha(body)).toBe(1);
  await scrollTo(body, "top");
  await expect.poll(() => alpha(body)).toBe(0);
});

test("the folder rows fade only while they scroll", async ({ page }) => {
  const dialog = await folders(page);
  const rows = dialog.locator('[data-slot="folder-rows"]');
  // Home holds a few folders, which fit.
  expect(await overflows(rows)).toBe(false);
  await expect.poll(() => alpha(rows)).toBe(1);

  for (let n = 1; n <= 30; n++) mkdirSync(join(h.project, "..", `folder-${n}`));
  await pickFolder(dialog, "projects");
  await expect(dialog.getByRole("button", { name: "folder-30" })).toBeAttached();
  expect(await overflows(rows)).toBe(true);
  await scrollTo(rows, "top");
  await expect.poll(() => alpha(rows)).toBe(0);
  await scrollTo(rows, "end");
  await expect.poll(() => alpha(rows)).toBe(1);
});

test("under reduced motion the foot stays faded, and nothing animates", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const body = await longSheet(page);
  await scrollTo(body, "end");
  expect(await alpha(body)).toBe(0);
  expect(await body.evaluate((el) => el.getAnimations().length)).toBe(0);
});
