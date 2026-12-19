import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { SPECIMEN_SECTIONS } from "../web/src/designLanguage.ts";
import { PRIMER_BACKGROUND, PRIMER_RAISED } from "./colour.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 201: Settings → Design shows the design language as the app renders it, section by
 * section under the doc's numbers. Its Light and Dark change that page only, each motion token
 * plays on its own Button, and Back returns to Settings.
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

async function openDesign(page: Page) {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  await page.getByRole("button", { name: "Show the design language" }).click();
  await expect(page).toHaveURL(`${h.base}/settings/design`);
  await expect(page.getByRole("heading", { level: 1, name: "Design" })).toBeVisible();
}

const backgroundOf = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

test("the Design page opens from Settings with every section, and Back returns", async ({
  page,
}) => {
  await openDesign(page);
  for (const section of SPECIMEN_SECTIONS) {
    await expect(
      page.getByRole("region", {
        name: `${section.number} ${section.name}`,
        exact: true,
      }),
    ).toBeAttached();
  }
  const entries = () => page.evaluate<number>("history.length");
  const opened = await entries();
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  await expect(
    page.getByRole("button", { name: "Show the design language" }),
  ).toBeVisible();

  // Up went back rather than forward, so opening the page again doesn't grow the history, and
  // the phone's Back agrees with Up.
  await page.getByRole("button", { name: "Show the design language" }).click();
  await expect(page).toHaveURL(`${h.base}/settings/design`);
  expect(await entries()).toBe(opened);
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  await expect(
    page.getByRole("button", { name: "Show the design language" }),
  ).toBeVisible();
});

test("the Design page opened by its address goes Up to Settings in its place", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const entries = await page.evaluate(() => window.history.length);
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(page).toHaveURL(`${h.base}/settings?tab=k-factory`);
  // Settings takes the Design page's history entry, as every other Up does (design language 3.1).
  expect(await page.evaluate(() => window.history.length)).toBe(entries);
  await expect(
    page.getByRole("button", { name: "Show the design language" }),
  ).toBeVisible();
});

test("Light and Dark change the Design page only, its Dialogs included", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openDesign(page);
  const shownIn = page.getByRole("radiogroup", { name: "Shown in" });
  await expect(shownIn.getByRole("radio", { name: "Light" })).toBeChecked();
  expect(await backgroundOf(page, "main")).toBe(PRIMER_BACKGROUND.light);

  await shownIn.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => backgroundOf(page, "main")).toBe(PRIMER_BACKGROUND.dark);
  // The app's own Appearance is untouched.
  expect(await page.evaluate("document.documentElement.classList.contains('dark')")).toBe(
    false,
  );
  expect(await page.evaluate("localStorage.getItem('k-factory.appearance')")).toBeNull();

  await page.getByRole("button", { name: "Open a Dialog" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // A dialog floats, so in dark it stands on the raised face (ticket 283, design language 1.5).
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    PRIMER_RAISED.dark,
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Show the design language" }),
  ).toBeVisible();
  expect(await backgroundOf(page, "body")).toBe(PRIMER_BACKGROUND.light);
  await expect(
    page
      .getByRole("radiogroup", { name: "Appearance" })
      .getByRole("radio", { name: "Follow the phone" }),
  ).toBeChecked();
});

test("a phone in dark opens the Design page in Dark, and Light shows it light", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openDesign(page);
  const shownIn = page.getByRole("radiogroup", { name: "Shown in" });
  await expect(shownIn.getByRole("radio", { name: "Dark" })).toBeChecked();
  await shownIn.getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => backgroundOf(page, "main")).toBe(PRIMER_BACKGROUND.light);
  expect(await backgroundOf(page, "body")).toBe(PRIMER_BACKGROUND.dark);
});

/** Plays `token` on its Button and returns what moved and how far the page shifted. */
async function play(page: Page, token: string) {
  const motion = page.getByRole("region", { name: "1.6 Motion", exact: true });
  const button = motion.getByRole("button", { name: `Play ${token}` });
  await button.scrollIntoViewIfNeeded();
  const before = (await recorded(page)).length;
  const shift = await shiftDuring(page, () => button.click());
  const moved = (await recorded(page))
    .slice(before)
    .filter((each) => each.on === `motion-${token}`);
  return { shift, moved };
}

test("each motion token plays on its Button with its own timing, and shifts nothing", async ({
  page,
}) => {
  await openDesign(page);
  // Nothing plays by itself.
  expect((await recorded(page)).filter((each) => each.on.startsWith("motion-"))).toEqual(
    [],
  );

  const open = await play(page, "open");
  expect(open.shift).toBeLessThan(0.001);
  expect(open.moved).toEqual([
    expect.objectContaining({
      kind: "script",
      properties: expect.arrayContaining(["opacity", "transform"]),
      durationMs: 300,
    }),
  ]);

  const close = await play(page, "close");
  expect(close.shift).toBeLessThan(0.001);
  expect(close.moved).toEqual([
    expect.objectContaining({
      kind: "script",
      properties: expect.arrayContaining(["opacity", "transform"]),
      durationMs: 200,
    }),
  ]);

  const hover = await play(page, "hover");
  expect(hover.shift).toBeLessThan(0.001);
  expect(hover.moved).toEqual([
    expect.objectContaining({
      kind: "transition",
      properties: ["background-color"],
      durationMs: 100,
    }),
  ]);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("with reduced motion, open and close fade at the close timing and hover keeps its own", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDesign(page);
  for (const token of ["open", "close"]) {
    const { shift, moved } = await play(page, token);
    expect(shift).toBeLessThan(0.001);
    expect(moved).toEqual([
      expect.objectContaining({
        kind: "script",
        properties: ["opacity"],
        durationMs: 200,
      }),
    ]);
  }
  const hover = await play(page, "hover");
  expect(hover.moved).toEqual([
    expect.objectContaining({
      kind: "transition",
      properties: ["background-color"],
      durationMs: 100,
    }),
  ]);
});

test("the Design page shows the app's own notices and words, as the design language asks", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const section = (name: string) => page.getByRole("region", { name, exact: true });

  // 2.2: the Exited notice in the app's words, never "ended" (design language 4).
  await expect(
    section("2.2 Status and feedback").getByText("Claude Code has exited"),
  ).toBeVisible();

  // 2.3: a destructive Button is only the confirm inside its AlertDialog; what opens it is an
  // outline Button.
  const choosing = section("2.3 Choosing and acting");
  await choosing.getByRole("button", { name: "Delete Idea" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  // 3.3: a failed read offers Retry.
  const states = section("3.3 States");
  await states.getByRole("radio", { name: "Failed" }).click();
  await expect(states.getByRole("button", { name: "Retry" })).toBeVisible();

  // 3.10: the page notice is the app's own Host notice, in its attention band with the data's age.
  const notices = section("3.10 Situational feedback and page notices");
  await expect(notices.getByText("Can't reach the Host")).toBeVisible();
  await expect(notices.getByText(/^Last read 2 min ago\./)).toBeVisible();
});

test("the Design page draws the RadioGroup the app now uses for a Session policy (ticket 181)", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const policy = page.getByRole("radiogroup", { name: "Session policy" });
  await expect(policy.getByRole("radio")).toHaveCount(2);
  await policy.getByRole("radio", { name: "Fresh" }).click();
  await expect(policy.getByRole("radio", { name: "Fresh" })).toBeChecked();
});

test("the Design page's numbers are tabular, each value strong and its rest muted (ticket 836)", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const numbers = page.getByRole("region", { name: "1.8 Numbers", exact: true });
  const figure = numbers.locator("[data-slot=figure]").first();
  await expect(figure).toBeVisible();
  const look = (selector: string) =>
    numbers
      .locator(selector)
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          colour: style.color,
          weight: Number(style.fontWeight),
          numeric: style.fontVariantNumeric,
          family: style.fontFamily,
        };
      });
  const whole = await look("[data-slot=figure]");
  const value = await look("[data-slot=figure-value]");
  expect(whole.numeric).toBe("tabular-nums");
  expect(value.numeric).toBe("tabular-nums");
  expect(value.colour).not.toBe(whole.colour);
  expect(value.weight).toBeGreaterThan(whole.weight);
  // A reading is data, so it is in the code font; a count in words keeps the text face.
  expect(whole.family).toMatch(/^"?Monaspace Neon/);
  expect(value.family).toBe(whole.family);
});

test("the Design page's status badges stand in their quiet pairs (ticket 836)", async ({
  page,
}) => {
  await page.goto(`${h.base}/settings/design`);
  const statuses = page.getByRole("region", {
    name: "2.2 Status and feedback",
    exact: true,
  });
  const look = (state: string) =>
    statuses
      .locator(`[data-status=${state}]`)
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return { fill: style.backgroundColor, words: style.color };
      });
  const working = await look("working");
  const finished = await look("finished");
  const exited = await look("exited");
  // A Live and a Done badge each take a tint of their hue and words of their own; a neutral
  // state keeps the plain grey pair.
  for (const pair of [working, finished]) {
    expect(pair.fill).not.toBe(exited.fill);
    expect(pair.words).not.toBe(exited.words);
  }
  expect(working.fill).not.toBe(finished.fill);
});
