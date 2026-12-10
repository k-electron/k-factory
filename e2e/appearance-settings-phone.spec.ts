import { resolve } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * #124: Settings offers the Appearance (Follow the phone, Light or Dark), kept on that Device
 * only and applied at once.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Primer's page background, light and dark (bgColor-default). */
const PRIMER = { light: "rgb(255, 255, 255)", dark: "rgb(13, 17, 23)" };

const background = (page: Page) =>
  page.evaluate<string>("getComputedStyle(document.body).backgroundColor");

function appearance(page: Page) {
  return page.getByRole("radiogroup", { name: "Appearance" });
}

async function anotherDevice(browser: Browser, scheme: "light" | "dark") {
  const context = await browser.newContext({
    colorScheme: scheme,
    extraHTTPHeaders: { "Tailscale-User-Login": LOGIN },
  });
  const page = await context.newPage();
  await page.goto(`${h.base}/settings`);
  await expect(page.getByRole("list", { name: "Stages" })).toBeVisible();
  return { page, close: () => context.close() };
}

test("choosing Light overrides the phone, survives a reload, and stays on this Device", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });
  await page.goto(`${h.base}/settings`);
  const choices = appearance(page);
  await expect(choices.getByRole("radio", { name: "Follow the phone" })).toBeChecked();
  expect(await background(page)).toBe(PRIMER.dark);

  await choices.getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => background(page)).toBe(PRIMER.light);
  expect(writes).toEqual([]);

  await page.reload();
  await expect(appearance(page).getByRole("radio", { name: "Light" })).toBeChecked();
  expect(await background(page)).toBe(PRIMER.light);

  const other = await anotherDevice(browser, "dark");
  await expect(
    appearance(other.page).getByRole("radio", { name: "Follow the phone" }),
  ).toBeChecked();
  expect(await background(other.page)).toBe(PRIMER.dark);
  await other.close();
});

test("Follow the phone tracks the phone again", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`${h.base}/settings`);
  const choices = appearance(page);
  await choices.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => background(page)).toBe(PRIMER.dark);

  await choices.getByRole("radio", { name: "Follow the phone" }).click();
  await expect.poll(() => background(page)).toBe(PRIMER.light);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(page)).toBe(PRIMER.dark);
  await page.reload();
  await expect(
    appearance(page).getByRole("radio", { name: "Follow the phone" }),
  ).toBeChecked();
});
