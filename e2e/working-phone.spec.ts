import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { recordMotion, runningLoops } from "./motion.ts";
import { openGrillSession, untilBoardRests } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 354 (Storyboards 2, 4 and 5, ADR 0059): a running Session says whether Claude Code is
 * Working on a turn or has handed it back. Live moves only while it works: the TopBar's light
 * and the chip's ripple rest on Your turn, and the words say which. The Idea sheet's default
 * Button follows: Open Session while it works, the first Route once the turn is the Owner's.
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

const topBar = (page: Page) => page.locator("header").first();
const subtitle = (page: Page) => topBar(page).locator('[data-slot="topbar-subtitle"]');

/** The TopBar lights and chip ripples that play now. */
const lights = async (page: Page) =>
  (await runningLoops(page)).filter((loop) => loop.name === "decor-travel");
const ripples = async (page: Page) =>
  (await runningLoops(page)).filter((loop) => loop.name === "decor-ripple");

const turnOf = (sessionId: string) => async () =>
  (await h.state()).sessions.find((session) => session.id === sessionId)?.turn;

test("a turn handed back with a plain-text question rests the light and says Your turn; a message sent starts it again", async ({
  page,
}, testInfo) => {
  const sessionId = await openGrillSession(h, page);
  // Its Prompt is typed in, unsent: the Owner's turn.
  await expect(subtitle(page)).toHaveText(/ · Your turn$/);
  await expect.poll(() => lights(page)).toEqual([]);
  const bar = await topBar(page).boundingBox();

  await h.send(sessionId, "/work");
  await expect(subtitle(page)).toHaveText(/ · Working$/);
  await expect.poll(() => lights(page)).toHaveLength(1);
  await testInfo.attach("working", {
    body: await page.screenshot(),
    contentType: "image/png",
  });

  await h.send(sessionId, "/grill-questions");
  await expect.poll(turnOf(sessionId)).toBe("yours");
  await expect(subtitle(page)).toHaveText(/ · Your turn$/);
  await expect.poll(() => lights(page)).toEqual([]);
  await testInfo.attach("your turn", {
    body: await page.screenshot(),
    contentType: "image/png",
  });

  // The Owner sends a message from the terminal: Claude Code takes the turn.
  const keys = page.locator(".xterm-helper-textarea");
  await keys.pressSequentially("/work");
  await keys.press("Enter");
  await expect(subtitle(page)).toHaveText(/ · Working$/);
  await expect.poll(() => lights(page)).toHaveLength(1);

  // Escape interrupts it, and the turn is the Owner's again, though no hook fires.
  await keys.press("Escape");
  await expect(subtitle(page)).toHaveText(/ · Your turn$/);
  await expect.poll(() => lights(page)).toEqual([]);

  // The words change in place: the TopBar never moved.
  expect(await topBar(page).boundingBox()).toEqual(bar);
});

test("on the board, a chip's dot ripples only while its Session works, and says so", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await untilSheetRests(page);
  await page.keyboard.press("Escape");
  await untilBoardRests(page);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toHaveAccessibleDescription(/Running/);
  await expect(chip).not.toHaveAccessibleDescription(/Working/);
  await expect.poll(() => ripples(page)).toEqual([]);

  await h.send(sessionId, "/work");
  await expect(chip).toHaveAccessibleDescription(/Working/);
  await expect.poll(() => ripples(page)).toHaveLength(1);

  await h.send(sessionId, "/grill-questions");
  await expect(chip).not.toHaveAccessibleDescription(/Working/);
  await expect.poll(() => ripples(page)).toEqual([]);
  // The dot itself stays, still: Live's colour still marks a running Session.
  await expect(chip.locator('[data-slot="live-dot"]')).toBeVisible();
});

/** The sheet's Buttons in the default variant, wherever they are in it. */
const defaults = (sheet: Locator) =>
  sheet.locator('[data-slot="button"][data-variant="default"]');

test("the Idea sheet's default Button is Open Session while Claude Code works, and the first Route once the turn is handed back", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/work");
  await expect.poll(turnOf(sessionId)).toBe("working");
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await untilSheetRests(page);
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  const open = row.getByRole("button", { name: "Open Session" });
  const firstRoute = sheet
    .getByRole("group", { name: "Routes" })
    .getByRole("button")
    .first();

  await expect(row).toContainText("Working");
  await expect(open).toHaveAttribute("data-variant", "default");
  await expect(firstRoute).toHaveAttribute("data-variant", "outline");
  await expect(defaults(sheet)).toHaveCount(1);

  await h.send(sessionId, "/grill-questions");
  await expect(row).toContainText("Your turn");
  await expect(open).toHaveAttribute("data-variant", "outline");
  await expect(firstRoute).toHaveAttribute("data-variant", "default");
});

test("the Session row shows one state, trailing its first line, which keeps its start and the row its size as the state changes", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await untilSheetRests(page);
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  // One badge, the Session's one state (ticket 836), after the words it trails.
  const badge = row.locator('[data-slot="badge"]');
  await expect(badge).toHaveCount(1);
  await expect(badge).toHaveText("Your turn");
  const words = row.getByText(/^Session at /);
  const before = await words.boundingBox();
  const rowBefore = await row.boundingBox();
  expect((await badge.boundingBox())?.x).toBeGreaterThan(before?.x ?? Infinity);
  await h.send(sessionId, "/work");
  await expect(badge).toHaveText("Working");
  expect((await words.boundingBox())?.x).toEqual(before?.x);
  expect((await words.boundingBox())?.y).toEqual(before?.y);
  expect(await row.boundingBox()).toEqual(rowBefore);
});

test("under reduced motion a Working Session shows the resting frame", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/work");
  await expect(subtitle(page)).toHaveText(/ · Working$/);
  expect(await lights(page)).toEqual([]);
  expect(await ripples(page)).toEqual([]);
});
