import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 167: a Session's context fill shows on its page, in the Idea sheet and, from 15%, on
 * its Idea's chip. The stand-in's window holds 200,000 tokens and each reply adds 16,000, so
 * the replies fill it 8%, 16%, 24% and 32%: neutral, then attention, then danger (the Owner's
 * lines: "For context 15% to amber and 25% to red").
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Sends `line` and waits for its reply in the terminal, after which the status line has run. */
async function reply(page: Page, sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(`got: ${line}`);
}

/** Sends `line` while another page shows, and waits for its reply in the Session's pane. */
async function replyUnseen(sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await expect.poll(() => h.screen(sessionId)).toContain(`got: ${line}`);
}

const contextMeter = (scope: Page | Locator) =>
  scope.getByRole("meter", { name: "Context fill" });

/** The colour a meter's fill shows. */
const fillColour = (meter: Locator) =>
  meter
    .locator("[data-slot=meter-indicator]")
    .evaluate((element) => getComputedStyle(element).backgroundColor);

test("the Session page's meter reads — at first, then the context fill after each reply", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const meter = contextMeter(page.getByRole("banner"));
  await expect(meter).toHaveAttribute("aria-valuetext", "No reading yet");
  await expect(page.getByRole("banner")).toContainText("—");

  await reply(page, sessionId, "one");
  await expect(meter).toHaveAttribute("aria-valuetext", "8% of the context window");
  await expect(meter).toHaveAttribute("aria-valuenow", "8");
  await expect(page.getByRole("banner")).toContainText("8%");
  expect(await fillColour(meter)).not.toBe(
    await computedColour(page, "var(--status-attention)"),
  );

  await reply(page, sessionId, "two");
  await expect(meter).toHaveAttribute(
    "aria-valuetext",
    "16% of the context window, filling up",
  );
  await expect
    .poll(() => fillColour(meter))
    .toBe(await computedColour(page, "var(--status-attention)"));

  await reply(page, sessionId, "three");
  await reply(page, sessionId, "four");
  await expect(meter).toHaveAttribute(
    "aria-valuetext",
    "32% of the context window, start fresh soon",
  );
  await expect
    .poll(() => fillColour(meter))
    .toBe(await computedColour(page, "var(--destructive)"));
});

test("the Reading view shows the context meter too, following each reply, its detail a tap away", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const reading = page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" });
  await reading.click();
  await expect(reading).toBeChecked();
  await expect(page.getByRole("region", { name: "Reading view" })).toBeVisible();
  const meter = contextMeter(page.getByRole("banner"));
  await expect(meter).toHaveAttribute("aria-valuetext", "No reading yet");

  await replyUnseen(sessionId, "one");
  await replyUnseen(sessionId, "two");
  await expect(meter).toHaveAttribute(
    "aria-valuetext",
    "16% of the context window, filling up",
  );
  await expect(page.getByRole("banner")).toContainText("16%");
  await expect(page.getByRole("region", { name: "Reading view" })).toBeVisible();

  await page.getByRole("button", { name: "Context fill details" }).click();
  const detail = page.getByRole("dialog", { name: "Context fill" });
  await expect(detail).toContainText("32,000 of 200,000 tokens");
});

test("a tap on the meter opens its detail: tokens, the window, the reading's age and the plan's usage", async ({
  page,
}) => {
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: 62, resets_at: Math.floor(Date.now() / 1000) + 3600 },
      seven_day: {
        used_percentage: 40,
        resets_at: Math.floor(Date.now() / 1000) + 86_400,
      },
    }),
  );
  const sessionId = await openGrillSession(h, page);
  await reply(page, sessionId, "one");
  await reply(page, sessionId, "two");
  await expect(contextMeter(page.getByRole("banner"))).toHaveAttribute(
    "aria-valuenow",
    "16",
  );

  await page.getByRole("button", { name: "Context fill details" }).click();
  const detail = page.getByRole("dialog", { name: "Context fill" });
  await expect(detail).toBeVisible();
  await expect(detail).toContainText("16% of the window");
  await expect(detail).toContainText("Filling up");
  await expect(detail).toContainText("32,000 of 200,000 tokens");
  await expect(detail).toContainText("Read just now");
  await expect(detail).toContainText("Plan usage");
  await expect(detail).toContainText("5h 62%");
  // Both of the plan's windows show here too (ticket 168).
  await expect(detail).toContainText("Week 40%");
  await expect(detail.getByRole("meter", { name: "Plan usage" })).toHaveCount(2);
  await expect(detail.getByRole("meter", { name: "Plan usage" }).first()).toHaveAttribute(
    "aria-valuenow",
    "62",
  );
});

test("the chip shows context fill only from 15%, with its words", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await reply(page, sessionId, "one");
  const workspaceId = (await h.state()).workspaces[0]?.id;
  await page.goto(`${h.base}/w/${workspaceId}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toBeVisible();
  await expect
    .poll(async () => (await h.state()).sessions[0]?.context?.tokens)
    .toBe(16_000);
  await expect(chip).not.toContainText("%");

  await replyUnseen(sessionId, "two");
  await expect(chip).toContainText("16%");
  await expect(chip).toContainText("Filling up");
  await expect(chip).toHaveAccessibleDescription(/Context 16%, filling up/);

  await replyUnseen(sessionId, "three");
  await replyUnseen(sessionId, "four");
  await expect(chip).toContainText("32%");
  await expect(chip).toContainText("Start fresh soon");
});

test("the Idea sheet shows the running Session's fill on its row and beside a Route that continues it", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await reply(page, sessionId, "one");
  await reply(page, sessionId, "two");
  const workspaceId = (await h.state()).workspaces[0]?.id;
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });

  await expect(
    contextMeter(sheet.getByRole("region", { name: "History" })),
  ).toHaveAttribute("aria-valuenow", "16");

  // Spec carries on the running Grill conversation; a prototype starts a fresh one.
  const continuing = sheet.locator("p", { hasText: "Continues the running Session" });
  await expect(continuing).toHaveCount(1);
  await expect(contextMeter(continuing)).toHaveAttribute("aria-valuenow", "16");
  await expect(
    sheet.getByRole("button", { name: "Move to Spec" }),
  ).toHaveAccessibleDescription(
    /Continues the running Session, 16% of the context window, filling up/,
  );
  await expect(
    sheet.getByRole("button", { name: /Needs a prototype/ }),
  ).not.toHaveAccessibleDescription(/Continues/);
});
