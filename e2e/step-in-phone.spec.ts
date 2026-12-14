import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";
import { hostNotice } from "./host.ts";
import { openGrillSession, showTerminal } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 263 (Storyboards 11 and 12): stepping in from the Session's page, on a phone too. More
 * in the TopBar holds Recover… and Close Session; Close Session asks nothing, since Carry on
 * undoes it, and lands where Up goes. Each notice of the Session's end offers its way on: Carry
 * on and Close Session where it exited or stopped, Carry on and a link to its Idea where it was closed elsewhere, Recover where its
 * conversation was lost.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const more = (page: Page) => page.getByRole("button", { name: "More", exact: true });
const item = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });
/** The page's notices (Alert, design language 3.2). */
const alerts = (page: Page) => page.locator('[data-slot="alert"]');
const sheet = (page: Page) => page.getByRole("dialog");
const historyLength = (page: Page) => page.evaluate(() => window.history.length);
/** Waits for the open menu's entrance (it scales up from 95%) to end, so a row measures whole. */
const menuRests = (page: Page) =>
  page
    .getByRole("menu")
    .evaluate((menu) =>
      Promise.all(
        menu
          .getAnimations({ subtree: true })
          .map((each) => each.finished.catch(() => undefined)),
      ),
    );

test("Close Session from More takes two taps, lands on the Idea's sheet, and its History says Closed", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const before = await historyLength(page);

  await more(page).click();
  await menuRests(page);
  const close = item(page, "Close Session");
  // At the menu's foot, under a separator, in danger text (Storyboard 11, step 2).
  await expect(close).toHaveAttribute("data-variant", "destructive");
  expect(tapLength((await close.boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );
  await expect(page.getByRole("menu").getByRole("separator")).toHaveCount(1);
  await close.click();

  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  expect(await historyLength(page)).toBe(before);
  await expect.poll(() => h.tmux.hasSession(sessionId)).toBe(false);
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem").last()).toContainText("Closed");
});

test("More → Recover… opens the Idea's Recover pane", async ({ page }) => {
  await openGrillSession(h, page);

  await more(page).click();
  await menuRests(page);
  const recover = item(page, "Recover…");
  expect(tapLength((await recover.boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );
  await recover.click();

  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+\/recover$/);
  await expect(sheet(page).getByRole("heading", { name: "Recover" })).toBeVisible();
});

test("a Workspace Session's More has Add Idea… and Close Session, and no Recover", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const opened = await h.api<{ sessionId: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/skills-setup`,
  );
  await page.goto(`${h.base}/s/${opened.body.sessionId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skills setup");

  await more(page).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Add Idea…", "Close Session"]);
  await item(page, "Close Session").click();
  await expect(page).toHaveURL(new RegExp(`/w/${ws.body.id}$`));
  await expect.poll(() => h.tmux.hasSession(opened.body.sessionId)).toBe(false);
});

test("a failed Close Session says why at More, and the page stays", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await page.route("**/api/sessions/*", (route) =>
    route.request().method() === "DELETE"
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "tmux didn't answer" }),
        })
      : route.continue(),
  );

  await more(page).click();
  await item(page, "Close Session").click();

  await expectCalloutAt(page, more(page), "tmux didn't answer");
  await expect(page).toHaveURL(new RegExp(`/s/${sessionId}$`));
  expect(await h.tmux.hasSession(sessionId)).toBe(true);
});

test("while the Host is lost Close Session is off and says it waits, and Recover… still opens", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const start = await h.down();
  await expect(hostNotice(page)).toBeVisible();

  await more(page).click();
  const close = item(page, "Close Session");
  await expect(close).toHaveAttribute("aria-disabled", "true");
  await expect(close).toHaveAccessibleDescription(/waits for the Host/i);
  await expect(close).toContainText("Waits for the Host");
  await expect(item(page, "Recover…")).not.toHaveAttribute("aria-disabled", "true");

  await page.keyboard.press("Escape");
  await start();
  await expect(hostNotice(page)).toBeHidden({ timeout: 10_000 });
});

test("an Exited Session's notice offers Carry on and Close Session, which closes it", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await showTerminal(page);
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+U");
  await page.keyboard.type("/exit");
  await page.keyboard.press("Enter");
  const notice = alerts(page).filter({ hasText: "Claude Code has exited" });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole("button", { name: "Carry on" })).toBeVisible();
  const close = notice.getByRole("button", { name: "Close Session", exact: true });
  await expect(close).toHaveAttribute("data-variant", "outline");

  await close.click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  await expect.poll(() => h.tmux.hasSession(sessionId)).toBe(false);
});

test("a Stopped Session's notice offers Carry on and Close Session", async ({ page }) => {
  await openGrillSession(h, page);
  await h.tmux.killServer();
  const notice = alerts(page).filter({ hasText: "This Session stopped" });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole("button", { name: "Carry on" })).toHaveAttribute(
    "data-variant",
    "default",
  );
  const close = notice.getByRole("button", { name: "Close Session", exact: true });
  await expect(close).toHaveAttribute("data-variant", "outline");

  await close.click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem").last()).toContainText("Closed");
});

test("a closed Session's notice offers Carry on, which continues its conversation", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  // Closed from elsewhere, as from another Device: the page's terminal ends.
  await h.api("DELETE", `/api/sessions/${sessionId}`);
  const notice = alerts(page).filter({ hasText: "This Session was closed" });
  await expect(notice).toContainText(
    "Carry on continues its conversation in a new Session, or open its Idea.",
  );

  await notice.getByRole("button", { name: "Carry on" }).click();
  await expect(page).not.toHaveURL(new RegExp(sessionId));
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
});

test("a Session closed elsewhere says it was closed and links to its Idea (ticket 184)", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.api("DELETE", `/api/sessions/${sessionId}`);
  const notice = alerts(page).filter({ hasText: "This Session was closed" });
  await expect(notice).toBeVisible();

  await notice.getByRole("link", { name: "its Idea" }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/?]+$/);
  await expect(sheet(page)).toContainText("Dark mode");
});

test("a lost conversation's notice offers Recover beside its Dismiss", async ({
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
  const notice = page.locator('[data-slot="alert"]').filter({
    hasText: "Its conversation couldn't be found",
  });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole("button", { name: "Dismiss" })).toBeVisible();
  const recover = notice.getByRole("button", { name: "Recover", exact: true });
  await expect(recover).toHaveAttribute("data-variant", "outline");

  await recover.click();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+\/recover$/);
});
