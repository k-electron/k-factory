import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a conversation that couldn't be found says so, on the page and in the History (#150)", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "hello");
  await expect(page.locator(".xterm-rows")).toContainText("got: hello");
  const first = h.launches()[0];
  process.kill(first?.pid as number, "SIGKILL");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  h.loseConversation(first?.args[1] as string);

  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  const notice = "Its conversation couldn't be found, so this is a new one.";
  await expect(page.getByText(notice)).toBeVisible();

  // Up from the Session opens its Idea's sheet (ticket 400).
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem").last()).toContainText(notice);
});

/** Opens a Grill Session, ends it, and carries it on into a new Session whose conversation was lost. */
async function lostAndCarriedOn(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "hello");
  await expect(page.locator(".xterm-rows")).toContainText("got: hello");
  const first = h.launches()[0];
  process.kill(first?.pid as number, "SIGKILL");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  h.loseConversation(first?.args[1] as string);
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  await expect(page.getByText(NOT_FOUND)).toBeVisible();
  return new URL(page.url()).pathname.split("/").at(-1) ?? "";
}

const NOT_FOUND = "Its conversation couldn't be found, so this is a new one.";

test("one notice at a time: a Session that exited says so, and its lost conversation waits (ticket 174)", async ({
  page,
}) => {
  await lostAndCarriedOn(page);
  const second = h.launches().at(-1);
  process.kill(second?.pid as number, "SIGKILL");

  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Dismiss" })).toHaveCount(0);

  // Nothing is lost: the Idea's History still says the conversation couldn't be found.
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const history = page.getByRole("region", { name: "History" });
  await expect(history).toContainText(NOT_FOUND);
});

test("one notice at a time: a lost conversation outranks Waiting, which shows once it is dismissed (ticket 174)", async ({
  page,
}) => {
  const sessionId = await lostAndCarriedOn(page);
  await page.locator(".xterm-helper-textarea").press("Enter");
  await expect.poll(() => h.screen(sessionId)).toContain("got: Carry on");
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await h.send(sessionId, "/ask");
  await expect
    .poll(
      async () => (await h.state()).sessions.find((s) => s.id === sessionId)?.attention,
    )
    .toBe("waiting");
  const waiting = page
    .getByRole("status")
    .filter({ hasText: "Claude Code is asking something" });

  await expect(page.getByText(NOT_FOUND)).toBeVisible();
  await expect(waiting).toHaveCount(0);

  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText(NOT_FOUND)).toHaveCount(0);
  await expect(waiting).toBeVisible();
});
