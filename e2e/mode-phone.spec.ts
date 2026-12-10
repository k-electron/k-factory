import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * #123: the web UI takes Primer's colours and Geist, in the mode the Device is in, and follows the
 * Device when it switches.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // Records whether the page was dark when its body first appeared, before any of the app's
  // own script ran: a page that starts in the wrong mode flashes.
  await context.addInitScript(`
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      window.__darkAtFirstPaint = document.documentElement.classList.contains("dark");
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  `);
});

test.afterEach(async () => {
  await h.close();
});

/** Primer's page background, light and dark (bgColor-default). */
const PRIMER = { light: "rgb(255, 255, 255)", dark: "rgb(13, 17, 23)" };

function shown(page: Page) {
  return page.evaluate<{
    background: string;
    font: string;
    colorScheme: string;
    themeColour: string | null;
    darkAtFirstPaint: boolean;
  }>(`(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = document.querySelector('meta[name="theme-color"]').content;
    document.body.append(probe);
    const themeColour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return {
      background: getComputedStyle(document.body).backgroundColor,
      font: getComputedStyle(document.body).fontFamily,
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      themeColour,
      darkAtFirstPaint: window.__darkAtFirstPaint,
    };
  })()`);
}

for (const mode of ["light", "dark"] as const) {
  test(`a Device in ${mode} mode gets Primer's ${mode} colours from the start`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: mode });
    await page.goto(h.base);
    await expect(
      page.getByRole("button", { name: "New Workspace" }).first(),
    ).toBeVisible();
    const look = await shown(page);
    expect(look.darkAtFirstPaint).toBe(mode === "dark");
    expect(look.background).toBe(PRIMER[mode]);
    expect(look.colorScheme).toBe(mode);
    expect(look.themeColour).toBe(PRIMER[mode]);
    expect(look.font).toMatch(/^"?Geist/);
  });
}

test("a page left open follows the Device when it switches", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(h.base);
  await expect(page.getByRole("button", { name: "New Workspace" }).first()).toBeVisible();
  expect((await shown(page)).background).toBe(PRIMER.light);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(async () => (await shown(page)).background).toBe(PRIMER.dark);
  expect((await shown(page)).themeColour).toBe(PRIMER.dark);

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(async () => (await shown(page)).background).toBe(PRIMER.light);
});
