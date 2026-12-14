import { resolve } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { PRIMER_BACKGROUND } from "./colour.ts";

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
  await page.goto(`${h.base}/settings?tab=k-factory`);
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
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const choices = appearance(page);
  await expect(choices.getByRole("radio", { name: "Follow the phone" })).toBeChecked();
  expect(await background(page)).toBe(PRIMER_BACKGROUND.dark);

  await choices.getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => background(page)).toBe(PRIMER_BACKGROUND.light);
  expect(writes).toEqual([]);

  await page.reload();
  await expect(appearance(page).getByRole("radio", { name: "Light" })).toBeChecked();
  expect(await background(page)).toBe(PRIMER_BACKGROUND.light);

  const other = await anotherDevice(browser, "dark");
  await expect(
    appearance(other.page).getByRole("radio", { name: "Follow the phone" }),
  ).toBeChecked();
  expect(await background(other.page)).toBe(PRIMER_BACKGROUND.dark);
  await other.close();
});

test("Follow the phone tracks the phone again", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const choices = appearance(page);
  await choices.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => background(page)).toBe(PRIMER_BACKGROUND.dark);

  await choices.getByRole("radio", { name: "Follow the phone" }).click();
  await expect.poll(() => background(page)).toBe(PRIMER_BACKGROUND.light);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(page)).toBe(PRIMER_BACKGROUND.dark);
  await page.reload();
  await expect(
    appearance(page).getByRole("radio", { name: "Follow the phone" }),
  ).toBeChecked();
});

for (const scheme of ["light", "dark"] as const) {
  test(`the picked Appearance is Selected, accent with a foreground border, in ${scheme}`, async ({
    page,
  }) => {
    // Ticket 441, design language 1.1: Selected is `accent` with a `foreground` border.
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${h.base}/settings?tab=k-factory`);
    const choices = appearance(page);
    await expect(choices.getByRole("radio", { name: "Follow the phone" })).toBeChecked();
    const foreground = await page.evaluate<string>(
      "getComputedStyle(document.body).color",
    );
    const border = (name: string) =>
      choices
        .getByRole("radio", { name })
        .evaluate((element) => getComputedStyle(element).borderTopColor);
    await expect.poll(() => border("Follow the phone")).toBe(foreground);
    expect(await border("Light")).not.toBe(foreground);
  });
}
