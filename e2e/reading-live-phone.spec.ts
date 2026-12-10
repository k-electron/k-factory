import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 143: the Reading view follows the conversation live. New turns appear as Claude Code
 * writes them, the view follows them at the bottom and holds the Owner's place when scrolled
 * up, and it moves with Claude Code to a new conversation.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const reply = (page: Page, line: string) =>
  reading(page).getByText(`Made-up reply to: ${line}`, { exact: true });
const question = (page: Page, n: number) =>
  reading(page).getByText(`made-up question ${n}`, { exact: true });

/** Sends `line` and waits for the stand-in to answer it in the terminal. */
async function send(page: Page, sessionId: string, line: string) {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(
    line.startsWith("/transcript")
      ? `wrote transcript`
      : line === "/clear"
        ? "cleared"
        : `got: ${line}`,
  );
}

async function openReading(page: Page) {
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(reading(page)).toBeVisible();
}

/** Marks the page, so a reload would show as the mark gone. */
async function markPage(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { kfMark: boolean }).kfMark = true;
  });
}
const stillMarked = (page: Page) =>
  page.evaluate(() => (window as unknown as { kfMark?: boolean }).kfMark === true);

test("a turn Claude Code writes appears without a reload and, at the bottom, scrolls into view", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await openReading(page);
  await expect(question(page, 45)).toBeInViewport();
  await markPage(page);

  await h.send(sessionId, "a message sent in the terminal");
  await expect(reply(page, "a message sent in the terminal")).toBeInViewport();
  await expect(
    reading(page).getByText("a message sent in the terminal", { exact: true }),
  ).toHaveCount(1);
  expect(await stillMarked(page)).toBe(true);

  // And again, each turn shown once.
  await h.send(sessionId, "and one more");
  await expect(reply(page, "and one more")).toBeInViewport();
  await expect(reply(page, "a message sent in the terminal")).toHaveCount(1);
  await expect(question(page, 45)).toHaveCount(1);
});

test("scrolled up, the turn being read stays put as new turns land below", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await openReading(page);
  await expect(question(page, 45)).toBeInViewport();

  await question(page, 32).evaluate((element) => element.scrollIntoView());
  await expect(question(page, 32)).toBeInViewport();
  const before = await question(page, 32).boundingBox();

  await h.send(sessionId, "a message while reading above");
  await expect(reply(page, "a message while reading above")).toBeAttached();
  await expect(reply(page, "a message while reading above")).not.toBeInViewport();
  const after = await question(page, 32).boundingBox();
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(2);

  // Back at the bottom, the view follows again.
  await reading(page).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await h.send(sessionId, "a message at the bottom");
  await expect(reply(page, "a message at the bottom")).toBeInViewport();
});

test("after /clear the view moves to the new conversation and follows it", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "before the clear");
  await openReading(page);
  await expect(reply(page, "before the clear")).toBeInViewport();
  await markPage(page);

  await h.send(sessionId, "/clear");
  await expect(reading(page).getByText("No messages yet")).toBeVisible();
  await expect(reply(page, "before the clear")).toHaveCount(0);

  await h.send(sessionId, "after the clear");
  await expect(reply(page, "after the clear")).toBeInViewport();
  expect(await stillMarked(page)).toBe(true);
});
