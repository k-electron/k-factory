import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour, PRIMER_BACKGROUND, PRIMER_RAISED } from "./colour.ts";

/**
 * #123: the web UI takes Primer's colours and Geist, in the Appearance the Device shows: its own
 * colour scheme, followed while a page is open, unless the Owner chose light or dark on it.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // Records what the page showed when its body first appeared, before any of the app's own
  // script ran: a page that starts in the other colour scheme flashes.
  await context.addInitScript(`
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      window.__firstPaint = {
        dark: document.documentElement.classList.contains("dark"),
        bars: document.querySelector('meta[name="theme-color"]')?.content ?? "",
      };
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  `);
});

test.afterEach(async () => {
  await h.close();
});

/** What the page shows now, and what it showed on its first frame. */
async function shown(page: Page) {
  const look = await page.evaluate<{
    background: string;
    font: string;
    colorScheme: string;
    bars: string;
    firstDark: boolean;
    firstBars: string;
  }>(`(() => ({
    background: getComputedStyle(document.body).backgroundColor,
    font: getComputedStyle(document.body).fontFamily,
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
    bars: document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? "",
    firstDark: window.__firstPaint.dark,
    firstBars: window.__firstPaint.bars,
  }))()`);
  return {
    ...look,
    bars: await computedColour(page, look.bars),
    firstBars: await computedColour(page, look.firstBars),
  };
}

async function workspaceWithIdea() {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Night reading" });
  return ws.body.id;
}

for (const scheme of ["light", "dark"] as const) {
  test(`a Device in ${scheme} gets Primer's ${scheme} colours on every page from the first frame`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const wsId = await workspaceWithIdea();
    const pages = [
      { path: "/", ready: page.getByRole("button", { name: "alpha", exact: true }) },
      {
        path: `/w/${wsId}`,
        ready: page.getByRole("button", { name: "Night reading", exact: true }),
      },
      { path: "/settings", ready: page.getByRole("list", { name: "Stages" }) },
    ];
    for (const { path, ready } of pages) {
      await page.goto(`${h.base}${path}`);
      await expect(ready).toBeVisible();
      const look = await shown(page);
      expect(look, path).toMatchObject({
        firstDark: scheme === "dark",
        firstBars: PRIMER_BACKGROUND[scheme],
        background: PRIMER_BACKGROUND[scheme],
        colorScheme: scheme,
        bars: PRIMER_BACKGROUND[scheme],
      });
      expect(look.font, path).toMatch(/^"?Geist/);
    }

    // An Idea's Sheet, opened on the board: it floats, so it stands on the raised face, a step
    // lighter than the page in dark (ticket 283, design language 1.5).
    await page.goto(`${h.base}/w/${wsId}`);
    await page.getByRole("button", { name: "Night reading", exact: true }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    expect(
      await page.evaluate<string>(
        `getComputedStyle(document.querySelector('[role="dialog"]')).backgroundColor`,
      ),
    ).toBe(PRIMER_RAISED[scheme]);
  });
}

test("a page left open follows the Device when it switches", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(h.base);
  await expect(page.getByRole("button", { name: "New Workspace" }).first()).toBeVisible();
  expect((await shown(page)).background).toBe(PRIMER_BACKGROUND.light);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect
    .poll(async () => (await shown(page)).background)
    .toBe(PRIMER_BACKGROUND.dark);
  expect((await shown(page)).bars).toBe(PRIMER_BACKGROUND.dark);

  await page.emulateMedia({ colorScheme: "light" });
  await expect
    .poll(async () => (await shown(page)).background)
    .toBe(PRIMER_BACKGROUND.light);
});

test("a choice kept on the Device wins over its colour scheme from the first frame", async ({
  page,
  context,
}) => {
  // The Settings switch that writes this comes with #124; the page reads it already.
  await context.addInitScript(`localStorage.setItem("k-factory.appearance", "light");`);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(h.base);
  await expect(page.getByRole("button", { name: "New Workspace" }).first()).toBeVisible();
  expect(await shown(page)).toMatchObject({
    firstDark: false,
    firstBars: PRIMER_BACKGROUND.light,
    background: PRIMER_BACKGROUND.light,
    colorScheme: "light",
    bars: PRIMER_BACKGROUND.light,
  });

  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  expect((await shown(page)).background).toBe(PRIMER_BACKGROUND.light);
});

test("Geist is preloaded from the Host, with its licence beside it", async ({ page }) => {
  await page.goto(h.base);
  const preload = page.locator('link[rel="preload"][as="font"][href*="geist"]');
  await expect(preload).toHaveCount(1);
  const href = await preload.getAttribute("href");
  expect(href).toMatch(/^\/assets\/geist-latin-wght-normal-.+\.woff2$/);
  expect(await preload.getAttribute("crossorigin")).not.toBeNull();
  expect((await page.request.get(`${h.base}${href}`)).status()).toBe(200);

  const licence = await page.request.get(`${h.base}/licences/geist-OFL.txt`);
  expect(licence.status()).toBe(200);
  expect(await licence.text()).toContain("SIL OPEN FONT LICENSE");
});
