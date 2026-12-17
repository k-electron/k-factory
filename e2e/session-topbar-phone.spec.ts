import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { token } from "./elevation.ts";
import { pageChanged } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 262 (Storyboard 2's TopBar, grill `docs/grills/2026-12-13-session-page.md`): a
 * Session's page names its Idea in full on a phone, beside the meters and More; switching views
 * resizes nothing; and the key row fits a 390 px phone. Ticket 814 (ADR 0069): the view switch,
 * Chat and TUI in words at the target size, floats in a pill at the top right under the TopBar,
 * with no band at the foot.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const TITLE = "Dark mode follows the system setting everywhere";

/** What the stand-in's status line reports as `rate_limits` from its next reply on. */
function rateLimits(fiveHour: number): void {
  const now = Math.floor(Date.now() / 1000);
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: fiveHour, resets_at: now + 3600 },
      seven_day: { used_percentage: 10, resets_at: now + 86_400 },
    }),
  );
}

/** An Idea titled `title` moved to Grill with no Move in the browser; its Session's id. */
async function grillSession(title = TITLE): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title,
    },
  );
  const { stages } = await h.state();
  const grill = stages.find((stage) => stage.name === "Grill");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: grill?.id },
  );
  await expect.poll(() => h.screen(moved.body.sessionId)).toContain("/grill-with-docs");
  return moved.body.sessionId;
}

/** Opens Session `sessionId`'s page in `view`. */
async function open(page: Page, sessionId: string, view: "chat" | "tui") {
  await page.goto(`${h.base}/s/${sessionId}?view=${view}`);
  await pageChanged(page);
}

const viewSwitch = (page: Page) => page.getByRole("radiogroup", { name: "View" });
const radio = (page: Page, name: "Chat" | "TUI") =>
  viewSwitch(page).getByRole("radio", { name });

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not laid out");
  return found;
}

test("the TopBar names the Idea in full beside the meters, with its Stage and Workspace under it", async ({
  page,
}) => {
  rateLimits(80);
  const sessionId = await grillSession();
  await h.send(sessionId, "one");
  await expect
    .poll(async () => (await h.state()).plan.fiveHour?.usedPercentage ?? null)
    .toBe(80);
  await open(page, sessionId, "chat");
  const bar = page.locator("[data-slot=topbar]");
  await expect(bar.getByRole("meter", { name: "Plan usage" })).toBeVisible();

  const title = bar.getByRole("heading", { level: 1 });
  await expect(title).toHaveText(TITLE);
  // It wraps rather than being cut to a word: on up to two lines, at least its first 20
  // characters show.
  const shown = await title.locator("[data-lands-idea]").evaluate((element) => {
    const text = element.firstChild as Text;
    const bottom = element.getBoundingClientRect().bottom + 1;
    const range = document.createRange();
    let count = 0;
    for (let i = 0; i < text.length; i++) {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.bottom > bottom) break;
      count = i + 1;
    }
    return {
      count,
      lines: Math.round(
        element.clientHeight / parseFloat(getComputedStyle(element).lineHeight),
      ),
    };
  });
  expect(shown.count).toBeGreaterThanOrEqual(20);
  expect(shown.lines).toBe(2);

  await expect(bar.getByText(/^Grill stage · alpha$/)).toBeVisible();
  await expect(bar.getByRole("button", { name: "Up", exact: true })).toBeVisible();
});

test("the context meter's Popover names the model", async ({ page }) => {
  const sessionId = await grillSession();
  await open(page, sessionId, "chat");
  await page.getByRole("button", { name: /Context fill/ }).click();
  await expect(page.getByRole("dialog")).toContainText("opus");
});

test("the view switch floats at the top right under the TopBar, in words at the target size, with no band at the foot", async ({
  page,
}) => {
  const sessionId = await grillSession();
  await open(page, sessionId, "chat");
  for (const name of ["Chat", "TUI"] as const) {
    await expect(radio(page, name)).toHaveText(name);
    expect(tapLength((await box(radio(page, name))).height)).toBeGreaterThanOrEqual(
      TAP_TARGET,
    );
  }
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("no viewport");
  const bar = await box(page.locator("[data-slot=topbar]").filter({ hasText: TITLE }));
  const pill = await box(viewSwitch(page));
  // Just under the TopBar, at the right edge, and narrower than half the page: it floats.
  expect(pill.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(pill.y).toBeLessThanOrEqual(bar.y + bar.height + 16);
  expect(viewport.width - (pill.x + pill.width)).toBeLessThanOrEqual(16);
  expect(pill.width).toBeLessThan(viewport.width / 2);
  // It casts the overlay shadow, as what floats does (design language 1.5).
  expect(
    await viewSwitch(page).evaluate(
      (element) =>
        getComputedStyle(element.closest("[data-slot=view-switch]") ?? element).boxShadow,
    ),
  ).not.toBe("none");
  // Nothing is under the Compose field: it reaches the foot of the page.
  const compose = await box(page.getByRole("form", { name: "Compose field" }));
  expect(compose.y + compose.height).toBeGreaterThanOrEqual(viewport.height - 1);

  await radio(page, "TUI").click();
  expect(await box(viewSwitch(page))).toEqual(pill);
  const keys = await box(page.getByRole("group", { name: "Extra keys" }));
  expect(keys.y + keys.height).toBeGreaterThanOrEqual(viewport.height - 1);
});

test("switching views resizes neither the terminal nor moves the switch", async ({
  page,
}) => {
  const sessionId = await grillSession();
  await open(page, sessionId, "tui");
  const terminal = page.locator(".xterm");
  await expect(terminal).toBeVisible();
  const before = { terminal: await box(terminal), band: await box(viewSwitch(page)) };

  await radio(page, "Chat").click();
  await expect(page.getByRole("region", { name: "Chat view" })).toBeVisible();
  expect(await box(viewSwitch(page))).toEqual(before.band);

  await radio(page, "TUI").click();
  await expect(page.getByRole("region", { name: "Chat view" })).toBeHidden();
  expect(await box(terminal)).toEqual(before.terminal);
  expect(await box(viewSwitch(page))).toEqual(before.band);
});

test("the chosen view's fill glides to the other on a switch, and cross-fades under reduced motion", async ({
  page,
}) => {
  const sessionId = await grillSession();
  await open(page, sessionId, "chat");
  const thumb = page.locator("[data-slot=view-switch-thumb]");
  const at = async () => (await box(thumb)).x;
  const chat = await at();
  // It slides by a transform transition, at the design language's open timing (1.6 rule 2).
  expect(
    await thumb.evaluate((element) => {
      const style = getComputedStyle(element);
      return { property: style.transitionProperty, duration: style.transitionDuration };
    }),
  ).toEqual({ property: "transform", duration: "0.3s" });
  await radio(page, "TUI").click();
  await expect.poll(at).toBeGreaterThan(chat);
  await expect(radio(page, "TUI")).toBeChecked();

  // Under reduced motion nothing slides (ADR 0029): the thumb goes, and the chosen item's own
  // fill cross-fades at the close timing.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(thumb).toBeHidden();
  const tui = radio(page, "TUI");
  expect(
    await tui.evaluate((element) => {
      const style = getComputedStyle(element);
      return { property: style.transitionProperty, duration: style.transitionDuration };
    }),
  ).toEqual({ property: "color, background-color", duration: "0.2s" });
  // Its fill fades in where it is.
  await expect
    .poll(() => tui.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe(await token(page, "background-color", "var(--accent)"));
});

test.describe("on a 390 px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the key row fits, its Enter wholly on screen", async ({ page }) => {
    const sessionId = await grillSession();
    await open(page, sessionId, "tui");
    const enter = page.getByRole("group", { name: "Extra keys" }).getByRole("button", {
      name: "Enter",
    });
    await expect(enter).toBeInViewport({ ratio: 1 - 1e-6 });
    expect(tapLength((await box(enter)).height)).toBeGreaterThanOrEqual(TAP_TARGET);
  });
});
