import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { openGrillSession, sendAndWait } from "./session.ts";

/**
 * Ticket 168: the plan's usage, the fuller of its two windows, on the Workspace TopBar, on the
 * Session page's from 75%, and in Settings; a notice while a Session is Limited. The Owner's
 * lines, Dec 10: usage marks at 75% and 90% are the sensible ones. Ticket 839: on Home it is a
 * tile under Needs you, with a line that says what it means now, and the TopBar has none.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** What the stand-in's status line reports as `rate_limits` from its next reply on. */
function rateLimits(
  fiveHour: number,
  sevenDay: number,
  resets: { fiveHour?: number; sevenDay?: number } = {},
): void {
  const now = Math.floor(Date.now() / 1000);
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: fiveHour, resets_at: resets.fiveHour ?? now + 3600 },
      seven_day: {
        used_percentage: sevenDay,
        resets_at: resets.sevenDay ?? now + 86_400,
      },
    }),
  );
}

/** Sends `line` and waits until the plan reading it brings has reached the server. */
async function replyWithPlan(sessionId: string, line: string, fiveHour: number) {
  await sendAndWait(h, sessionId, line);
  await expect
    .poll(async () => (await h.state()).plan.fiveHour?.usedPercentage ?? null)
    .toBe(fiveHour);
}

const planMeter = (scope: Page | Locator) =>
  scope.getByRole("meter", { name: "Plan usage" });

const fillColour = (meter: Locator) =>
  meter
    .locator("[data-slot=meter-indicator]")
    .evaluate((element) => getComputedStyle(element).backgroundColor);

/** Home's plan tile: the Card the plan's Meter sits in. */
const planTile = (page: Page) =>
  page.locator("[data-tile]").filter({ has: planMeter(page) });

const textColour = (element: Locator) =>
  element.evaluate((each) => getComputedStyle(each).color);

const workspaceId = async () => (await h.state()).workspaces[0]?.id ?? "";

test("nothing shows before any reading, or when the plan reports no limits", async ({
  page,
}) => {
  await page.goto(h.base);
  await expect(page.getByRole("heading", { name: "k-factory" })).toBeVisible();
  await expect(planMeter(page)).toHaveCount(0);

  // A reply with no rate limits: a plan without limits, or no subscription.
  const sessionId = await openGrillSession(h, page);
  await sendAndWait(h, sessionId, "one");
  await expect
    .poll(async () => (await h.state()).sessions[0]?.context?.tokens)
    .toBe(16_000);

  await page.goto(h.base);
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible();
  await expect(planMeter(page)).toHaveCount(0);
  await page.goto(`${h.base}/w/${await workspaceId()}`);
  await expect(page.getByRole("button", { name: "Workspace settings" })).toBeVisible();
  await expect(planMeter(page)).toHaveCount(0);

  await page.goto(`${h.base}/settings?tab=k-factory`);
  const section = page.getByRole("region", { name: "Plan usage" });
  await expect(section).toContainText("No usage to show");
  await expect(planMeter(section)).toHaveCount(0);
});

test("Home's tile and a Workspace's TopBar show the fuller window; a tap opens both, their resets and the reading's age", async ({
  page,
}) => {
  rateLimits(62, 40);
  const sessionId = await openGrillSession(h, page);
  await replyWithPlan(sessionId, "one", 62);

  await page.goto(h.base);
  // Home's TopBar has no plan meter: the tile is the one number (ticket 839).
  await expect(page.getByRole("heading", { name: "k-factory" })).toBeVisible();
  await expect(planMeter(page.getByRole("banner"))).toHaveCount(0);
  const tile = planTile(page);
  await expect(planMeter(tile)).toHaveAttribute("aria-valuenow", "62");
  await expect(planMeter(tile)).toHaveAttribute(
    "aria-valuetext",
    /^5-hour window 62% used\. Room left\. Lasts until it resets at \d\d:\d\d$/,
  );
  await expect(tile).toContainText("5h 62%");
  // Four hours into the window at 62%, it lasts until it resets.
  await expect(tile).toContainText(/Lasts until it resets at \d\d:\d\d/);
  expect(await fillColour(planMeter(tile))).not.toBe(
    await computedColour(page, "var(--status-attention)"),
  );
  // A quiet block (ticket 851): the muted fill, no border, no shadow, one step inside the cards'
  // corner; its status word from the Meter's levels, and only its line's time in ink.
  const face = await tile.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      border: style.borderTopWidth,
      shadow: style.boxShadow,
      ground: style.backgroundColor,
      corner: style.borderTopLeftRadius,
    };
  });
  expect(face).toEqual({
    border: "0px",
    shadow: "none",
    ground: await computedColour(page, "var(--shade-band)"),
    corner: "10px",
  });
  await expect(tile.locator("[data-slot=tile-status]")).toHaveText("Room left");
  await expect(tile.locator("[data-slot=tile-dot]")).toBeVisible();
  const line = tile.locator("[data-slot=tile-line]");
  await expect(line.locator("[data-ink]")).toHaveText(/^\d\d:\d\d$/);
  expect(await textColour(line.locator("[data-ink]"))).toBe(
    await computedColour(page, "var(--foreground)"),
  );
  expect(await textColour(line)).toBe(
    await computedColour(page, "var(--muted-foreground)"),
  );
  await tile.click();
  const detail = page.getByRole("dialog", { name: "Plan usage" });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("meter")).toHaveCount(2);
  await expect(detail).toContainText("5h 62%");
  await expect(detail).toContainText("Week 40%");
  await expect(detail.getByText(/^Resets /)).toHaveCount(2);
  await expect(detail).toContainText("Read just now");
  await page.keyboard.press("Escape");

  await page.goto(`${h.base}/w/${await workspaceId()}`);
  await expect(planMeter(page.getByRole("banner"))).toHaveAttribute(
    "aria-valuenow",
    "62",
  );
  await expect(page.getByRole("banner")).toContainText("5h 62%");

  // Below 75%, the Session's own TopBar leaves it to the context meter's popover.
  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(page.getByRole("button", { name: "Context fill details" })).toBeVisible();
  await expect(planMeter(page.getByRole("banner"))).toHaveCount(0);
});

test("attention from 75% and danger from 90%, each with words, and on the Session's TopBar too", async ({
  page,
}) => {
  rateLimits(40, 80);
  const sessionId = await openGrillSession(h, page);
  await replyWithPlan(sessionId, "one", 40);

  const banner = page.getByRole("banner");
  await expect(planMeter(banner)).toHaveAttribute(
    "aria-valuetext",
    "Weekly window 80% used, nearing the limit",
  );
  // Short beside the context meter, so the Idea's name keeps its room.
  await expect(banner).toContainText("80%");
  await expect
    .poll(() => fillColour(planMeter(banner)))
    .toBe(await computedColour(page, "var(--status-attention)"));
  await page.goto(h.base);
  await expect(planTile(page)).toContainText("Week 80%");

  rateLimits(93, 80);
  await replyWithPlan(sessionId, "two", 93);
  await page.goto(h.base);
  const home = planTile(page);
  await expect(planMeter(home)).toHaveAttribute(
    "aria-valuetext",
    /^5-hour window 93% used, limit soon\. /,
  );
  await expect
    .poll(() => fillColour(planMeter(home)))
    .toBe(await computedColour(page, "var(--destructive)"));
  await home.click();
  const detail = page.getByRole("dialog", { name: "Plan usage" });
  await expect(detail).toContainText("5h 93% · Limit soon");
  await expect(detail).toContainText("Week 80% · Nearing the limit");
});

test("Settings shows both windows with their reset times", async ({ page }) => {
  rateLimits(62, 40);
  const sessionId = await openGrillSession(h, page);
  await replyWithPlan(sessionId, "one", 62);

  await page.goto(`${h.base}/settings?tab=k-factory`);
  const section = page.getByRole("region", { name: "Plan usage" });
  await section.scrollIntoViewIfNeeded();
  await expect(planMeter(section)).toHaveCount(2);
  await expect(section).toContainText("5h 62%");
  await expect(section).toContainText("Week 40%");
  await expect(section.getByText(/^Resets /)).toHaveCount(2);
  await expect(section).toContainText("Read just now");
});

test("on Home the plan tile keeps its slot before a reading, so its arrival moves nothing", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await page.goto(h.base);
  const tiles = page.locator("[data-tile]");
  const working = tiles.filter({ hasText: "Sessions" });
  await expect(working).toContainText("0 of 1");
  await expect(working).toContainText("Your turn on 1");
  const card = page.locator("[data-slot=workspace-card]");
  await expect(card).toBeVisible();
  // Once Home has risen in.
  await expect(page.locator(".decor-rise")).toHaveCount(0);
  const before = await card.boundingBox();

  rateLimits(62, 40);
  await replyWithPlan(sessionId, "one", 62);
  await expect(planTile(page)).toBeVisible();
  // Both tiles in one row, inside a phone's first screen.
  const plan = await planTile(page).boundingBox();
  const beside = await working.boundingBox();
  expect(plan?.y).toBe(beside?.y);
  expect((beside?.y ?? 0) + (beside?.height ?? 0)).toBeLessThan(
    page.viewportSize()?.height ?? 0,
  );
  expect(await card.boundingBox()).toEqual(before);
});

test("a stop on the rate limit shows Limited until its reset, which then goes", async ({
  page,
}) => {
  const resetsAt = Math.floor(Date.now() / 1000) + 12;
  rateLimits(100, 85, { fiveHour: resetsAt });
  const sessionId = await openGrillSession(h, page);
  await replyWithPlan(sessionId, "one", 100);
  await expect(page.getByRole("status").filter({ hasText: "Limited" })).toHaveCount(0);

  await sendAndWait(h, sessionId, "/rate-limit", "rate limit reached");
  const notice = page.getByRole("status").filter({ hasText: "Limited until" });
  await expect(notice).toBeVisible();
  // A flat band, like every Alert (design language 1.5): no shadow.
  expect(await notice.evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");

  await page.goto(h.base);
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Sessions can go on once it resets");

  await expect(notice).toHaveCount(0, { timeout: 20_000 });
  // The 5-hour window has reset with it, so the week shows.
  await expect(planTile(page)).toContainText("Week 85%");
});

test("while Waiting, the Chat view's Waiting notice outranks Limited, which comes back once it is answered", async ({
  page,
}) => {
  rateLimits(100, 85, { fiveHour: Math.floor(Date.now() / 1000) + 600 });
  const sessionId = await openGrillSession(h, page);
  await replyWithPlan(sessionId, "one", 100);
  await sendAndWait(h, sessionId, "/rate-limit", "rate limit reached");
  const limited = page.getByRole("status").filter({ hasText: "Limited until" });
  const waiting = page
    .getByRole("status")
    .filter({ hasText: "Claude Code is asking something" });
  const view = (name: "Chat" | "TUI") =>
    page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });

  await view("Chat").click();
  await expect(limited).toBeVisible();

  // One page notice at a time, the most urgent (design language 3.2): Waiting needs the
  // Owner, while Limited goes by itself.
  await sendAndWait(h, sessionId, "/ask", "Do you want to proceed?");
  await expect(waiting).toBeVisible();
  await expect(limited).toHaveCount(0);

  // The TUI view shows the question itself, so Limited is the page's notice there.
  await view("TUI").click();
  await expect(limited).toBeVisible();
  await page.locator(".xterm-helper-textarea").press("n");
  await expect
    .poll(
      async () => (await h.state()).sessions.find((s) => s.id === sessionId)?.attention,
    )
    .toBeNull();
  await view("Chat").click();
  await expect(waiting).toHaveCount(0);
  await expect(limited).toBeVisible();
});
