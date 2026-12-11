import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { backdropContrast } from "./colour.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  runningLoops,
  setPageHidden,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 240 (spec 238, ADR 0046): Home greets the Owner with a slow colour wash at the top of
 * its content, and its Workspace cards rise in on the first draw and answer the touch. Phone
 * first, Chromium only (design language 1.6 and 3.12).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const NAMES = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
  "theta",
  "iota",
  "kappa",
];

/** Adds `count` Workspaces, each on its own project folder, and returns their ids. */
async function workspaces(count: number): Promise<string[]> {
  const ids: string[] = [];
  for (const name of NAMES.slice(0, count)) {
    const folder = join(h.root, "projects", name);
    mkdirSync(folder, { recursive: true });
    const made = await h.api<{ id: string }>("POST", "/api/workspaces", { folder });
    ids.push(made.body.id);
  }
  return ids;
}

/** The decorative loops running now: Home's one is its wash. */
const decorLoops = async (page: Page) =>
  (await runningLoops(page)).filter((loop) => loop.name.startsWith("decor-"));

const WASH = [{ on: "home-wash", name: "decor-drift" }];

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, Home's wash drifts and every line of text on Home reads over it`, async ({
    page,
  }) => {
    await workspaces(3);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(h.base);
    const cards = page.getByRole("main").getByRole("listitem");
    await expect(cards).toHaveCount(3);
    await expect.poll(() => decorLoops(page)).toEqual(WASH);
    // The wash is a picture only: nothing in it can be read or tapped.
    await expect(page.locator('[data-slot="home-wash"]')).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await page.waitForTimeout(800);

    const banner = page.getByRole("banner");
    const lines = [
      banner.getByRole("heading", { level: 1 }),
      banner.getByText("Workspaces", { exact: true }),
    ];
    for (const card of await cards.all()) {
      lines.push(card.getByRole("button"));
      for (const line of await card.locator('[data-slot="card-description"]').all())
        lines.push(line);
    }
    expect(lines).toHaveLength(2 + 3 * 3);
    for (const line of lines) {
      const { ratio, text, worst } = await backdropContrast(line);
      expect(ratio, `${text} over ${worst}`).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test("the wash is Home's alone", async ({ page }) => {
  const [id] = await workspaces(1);
  await page.goto(h.base);
  await expect.poll(() => decorLoops(page)).toEqual(WASH);
  await page.goto(`${h.base}/w/${id}`);
  await expect(page.getByRole("banner").getByRole("heading", { level: 1 })).toHaveText(
    "alpha",
  );
  await expect(page.locator('[data-slot="home-wash"]')).toHaveCount(0);
  await page.goto(`${h.base}/settings`);
  await expect(page.locator('[data-slot="home-wash"]')).toHaveCount(0);
});

test("the wash rests while the page is hidden or scrolled off-screen", async ({
  page,
}) => {
  await workspaces(10);
  await page.goto(h.base);
  await expect.poll(() => decorLoops(page)).toEqual(WASH);

  await setPageHidden(page, true);
  expect(await decorLoops(page)).toEqual([]);
  await setPageHidden(page, false);
  expect(await decorLoops(page)).toEqual(WASH);

  const main = page.getByRole("main");
  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect.poll(() => decorLoops(page)).toEqual([]);
  await main.evaluate((el) => el.scrollTo({ top: 0 }));
  await expect.poll(() => decorLoops(page)).toEqual(WASH);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("under reduced motion the wash stands still", async ({ page }) => {
  await workspaces(3);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(h.base);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
  await expect(page.locator('[data-slot="home-wash"]')).toBeAttached();
  await page.waitForTimeout(300);
  expect(await decorLoops(page)).toEqual([]);
});

test("Home's first draw shifts nothing and blocks no frame for long", async ({
  page,
}) => {
  await workspaces(3);
  await page.goto(`${h.base}/settings`);
  const blocked = await longestBlockDuring(page, async () => {
    // Back to Home within the app: Home's first draw, watched from before it starts.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
    await page.waitForTimeout(800);
  });
  expect(blocked).toBeLessThan(100);
  expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});
