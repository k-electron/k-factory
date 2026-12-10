import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { gitEnv } from "../src/server/git-env.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";
import { openGrillSession } from "./session.ts";

/**
 * #152: Recover, from the Idea sheet, lists the Idea's conversations to carry on in and saves the
 * Workspace folder's unsaved work to a rescue branch.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: h.project, encoding: "utf8", env: gitEnv() });

/** The Workspace folder as a git checkout with one commit and one unsaved change. */
function checkoutWithAChange(): void {
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test Owner");
  git("config", "user.email", "owner@example.invalid");
  // The stand-in GitHub keeps its Issues in the folder.
  writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
  writeFileSync(join(h.project, "notes.md"), "first\n");
  git("add", ".");
  git("commit", "-q", "-m", "Start");
  writeFileSync(join(h.project, "notes.md"), "first\nsecond\n");
}

/** The Grill Session's Idea, its Session stopped, with its sheet open at Recover. */
async function recovering(page: Page, opened?: string, loads = true) {
  const sessionId = opened ?? (await openGrillSession(h, page));
  await h.api("DELETE", `/api/sessions/${sessionId}`);
  await page.goBack();
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Recover" }).click();
  await expect(sheet.getByRole("heading", { name: "Recover" })).toBeVisible();
  if (loads)
    await expect(sheet.getByRole("region", { name: "Unsaved work" })).toBeVisible();
  return { sheet, sessionId };
}

test("Recover carries on in one of the Idea's conversations, in a new Session", async ({
  page,
}) => {
  const { sheet, sessionId } = await recovering(page);
  const conversations = sheet.getByRole("region", { name: "Conversations" });
  const row = conversations.getByRole("listitem").first();
  await expect(row).toContainText("Grill");
  await expect(row).toContainText("opus");

  await row.getByRole("button", { name: "Carry on" }).click();
  await expect(page).toHaveURL(/\/s\//);
  expect(new URL(page.url()).pathname).not.toContain(sessionId);
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped");
});

test("Recover saves the unsaved work to a branch and names it", async ({ page }) => {
  checkoutWithAChange();
  const { sheet } = await recovering(page);
  const work = sheet.getByRole("region", { name: "Unsaved work" });
  await expect(work).toContainText("notes.md");

  await work.getByRole("button", { name: "Save to a branch" }).click();
  await expect(work.getByRole("status")).toContainText(/rescue\/\d+-\d{8}-\d{6}/);
  expect(git("branch", "--list", "rescue/*")).toMatch(/rescue\//);
  expect(git("status", "--porcelain")).toContain("notes.md"); // still unsaved here
});

test("a folder that isn't a git checkout has nothing to save, and Back returns to the Idea", async ({
  page,
}) => {
  const { sheet } = await recovering(page);
  const work = sheet.getByRole("region", { name: "Unsaved work" });
  await expect(work).toContainText("isn't a git checkout");
  await expect(work.getByRole("button", { name: "Save to a branch" })).toHaveCount(0);

  await sheet.getByRole("button", { name: "Back to the Idea" }).click();
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
});

test("a failed Carry on says why at its button", async ({ page }) => {
  const { sheet } = await recovering(page);
  await page.route(/\/recover\/carry-on$/, (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ error: "A running Session is in this conversation" }),
    }),
  );
  const carryOn = sheet
    .getByRole("region", { name: "Conversations" })
    .getByRole("button", { name: "Carry on" })
    .first();
  await carryOn.click();
  await expectCalloutAt(page, carryOn, "A running Session is in this conversation");
});

test("a conversation whose transcript is gone says so, with how long ago it was", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "first thoughts");
  const { transcript } = await eventually(async () => {
    const seen = await h.tmux.reported(sessionId);
    expect(seen?.transcript).toBeTruthy();
    return seen as { transcript: string };
  });
  await pause(500); // k-factory's poll keeps what was reported
  rmSync(transcript);
  const { sheet } = await recovering(page, sessionId);
  const row = sheet
    .getByRole("region", { name: "Conversations" })
    .getByRole("listitem")
    .first();
  await expect(row).toContainText("Transcript missing");
  await expect(row).toContainText("just now");
});

test("a clean folder has nothing to save", async ({ page }) => {
  checkoutWithAChange();
  git("commit", "-q", "-am", "Saved");
  const { sheet } = await recovering(page);
  const work = sheet.getByRole("region", { name: "Unsaved work" });
  await expect(work).toContainText("Nothing to save");
  await expect(work.getByRole("button", { name: "Save to a branch" })).toHaveCount(0);
});

test("a failed read says so, and Retry reads again", async ({ page }) => {
  let failing = true;
  await page.route(/\/recover$/, (route) =>
    failing
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Internal error" }),
        })
      : route.continue(),
  );
  const { sheet } = await recovering(page, undefined, false);
  await expect(sheet).toContainText("Couldn't read what there is to recover");
  failing = false;
  await sheet.getByRole("button", { name: "Retry" }).click();
  await expect(sheet.getByRole("region", { name: "Conversations" })).toBeVisible();
});
