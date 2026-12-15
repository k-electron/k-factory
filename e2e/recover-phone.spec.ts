import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { gitEnv } from "../src/server/git-env.ts";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";
import { groundOf, token } from "./elevation.ts";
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

/** The Workspace folder as a git checkout with one commit. */
function checkout(): void {
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test Owner");
  git("config", "user.email", "owner@example.invalid");
  // The stand-in GitHub keeps its Issues in the folder.
  writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
  writeFileSync(join(h.project, "notes.md"), "first\n");
  git("add", ".");
  git("commit", "-q", "-m", "Start");
}

/** The Idea's own worktree, where its Sessions work in a git Workspace (ticket 655). */
async function ideaWork(): Promise<string> {
  const name = (await h.state()).ideas[0]?.worktree ?? "";
  expect(name).not.toBe("");
  return join(h.project, ".claude", "worktrees", name);
}

/** The Grill Session's Idea, its Session stopped, with its sheet open at Recover. */
async function recovering(page: Page, opened?: string, loads = true) {
  const sessionId = opened ?? (await openGrillSession(h, page));
  await h.api("DELETE", `/api/sessions/${sessionId}`);
  // Up from the Session goes to its Idea's sheet (ticket 400).
  await page.getByRole("button", { name: "Up", exact: true }).click();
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
  // One Carry on, on the conversation's own page, not a Button on every row (ADR 0047).
  await expect(conversations.getByRole("button", { name: "Carry on" })).toHaveCount(0);

  await row.getByRole("link").click();
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page).toHaveURL(/\/s\//);
  expect(new URL(page.url()).pathname).not.toContain(sessionId);
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped");
});

test("Recover saves the unsaved work to a branch and names it", async ({ page }) => {
  checkout();
  const opened = await openGrillSession(h, page);
  const ideaFolder = await ideaWork();
  writeFileSync(join(ideaFolder, "notes.md"), "first\nsecond\n");
  const { sheet } = await recovering(page, opened);
  const work = sheet.getByRole("region", { name: "Unsaved work" });
  await expect(work).toContainText("notes.md");

  await work.getByRole("button", { name: "Save to a branch" }).click();
  await expect(work.getByRole("status")).toContainText(/rescue\/\d+-\d{8}-\d{6}/);
  expect(git("branch", "--list", "rescue/*")).toMatch(/rescue\//);
  // Still unsaved in the Idea's worktree.
  expect(
    execFileSync("git", ["status", "--porcelain"], {
      cwd: ideaFolder,
      encoding: "utf8",
      env: gitEnv(),
    }),
  ).toContain("notes.md");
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
  await sheet
    .getByRole("region", { name: "Conversations" })
    .getByRole("link")
    .first()
    .click();
  const carryOn = page.getByRole("button", { name: "Carry on" });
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

  // Its page says it can't be read, and still offers Carry on (ticket 267).
  await row.getByRole("link").click();
  await expect(page.getByRole("region", { name: "Reading view" })).toContainText(
    "can't be read",
  );
  await expect(page.getByRole("button", { name: "Carry on" })).toBeVisible();
});

test("a clean folder is one line under the conversations, which lead (ticket 362)", async ({
  page,
}) => {
  checkout();
  const { sheet } = await recovering(page);
  const work = sheet.getByRole("region", { name: "Unsaved work" });
  await expect(work).toHaveText("Nothing unsaved in the folder");
  await expect(work.getByRole("button", { name: "Save to a branch" })).toHaveCount(0);
  const conversations = await sheet
    .getByRole("region", { name: "Conversations" })
    .boundingBox();
  const line = await work.boundingBox();
  expect(conversations && line && conversations.y < line.y).toBe(true);
});

test("with changed files and three conversations, Unsaved work leads and Save to a branch is in the first screen (ticket 362)", async ({
  page,
}) => {
  checkout();
  const opened = await conversations(page, 3);
  const at = await ideaWork();
  writeFileSync(join(at, "notes.md"), "first\nsecond\n");
  // Three times the files a walk shows, so the well scrolls inside its eight rows.
  for (let n = 1; n <= 24; n++) writeFileSync(join(at, `draft-${n}.md`), `${n}\n`);
  const { sheet } = await recovering(page, opened);
  await expect(
    sheet.getByRole("region", { name: "Conversations" }).getByRole("listitem"),
  ).toHaveCount(3);
  const work = sheet.getByRole("region", { name: "Unsaved work" });
  const conversationsBox = await sheet
    .getByRole("region", { name: "Conversations" })
    .boundingBox();
  const workBox = await work.boundingBox();
  expect(workBox && conversationsBox && workBox.y < conversationsBox.y).toBe(true);

  // The files in a well of fixed height that scrolls inside.
  const files = work.getByRole("list", { name: "Changed files" });
  await expect(files.getByRole("listitem")).toHaveCount(25);
  expect(await files.evaluate((well) => well.scrollHeight > well.clientHeight)).toBe(
    true,
  );
  await expect(work.getByRole("button", { name: "Save to a branch" })).toBeInViewport({
    ratio: 1,
  });
});

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, Recover's header keeps the Idea's Flow colour (ticket 362)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const sessionId = await openGrillSession(h, page);
    await h.api("DELETE", `/api/sessions/${sessionId}`);
    await page.getByRole("button", { name: "Up", exact: true }).click();
    const sheet = page.getByRole("dialog");
    const header = sheet.locator('[data-slot="sheet-header"]');
    const wash = (el: Element) => getComputedStyle(el).backgroundImage;
    await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
    const details = await header.evaluate(wash);
    expect(details).toMatch(/gradient/);
    await sheet.getByRole("button", { name: "Recover" }).click();
    await expect(sheet.getByRole("heading", { name: "Recover" })).toBeVisible();
    expect(await header.evaluate(wash)).toBe(details);
    // The wash stands on a band, as the sheet's own header does, never on the raised face, where
    // grey words over it would read under 4.5:1 in dark (ticket 624).
    expect(await groundOf(header)).toBe(
      await token(page, "background-color", "var(--shade-band)"),
    );
  });
}

test("a conversation whose Session still runs offers Open Session, which opens it (ticket 362)", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Recover" }).click();
  await sheet
    .getByRole("region", { name: "Conversations" })
    .getByRole("link")
    .first()
    .click();
  const foot = page.getByRole("contentinfo");
  await expect(foot).toContainText("still runs");
  await expect(page.getByRole("button", { name: "Carry on" })).toHaveCount(0);
  await foot.getByRole("button", { name: "Open Session" }).click();
  await expect(page).toHaveURL(new RegExp(`/s/${sessionId}$`));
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

/** Says `line` in the Session and waits for the stand-in's reply to land in its transcript. */
async function say(sessionId: string, line: string): Promise<void> {
  await h.send(sessionId, line);
  await eventually(async () =>
    expect(await h.screen(sessionId)).toContain(`got: ${line}`),
  );
}

const PLANS = [
  "keep the plan with tabs",
  "try the plan with a drawer",
  "go with a sheet",
];

/** `count` conversations at Grill, each with its own last reply, all but the last cleared away. */
async function conversations(page: Page, count: number): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  for (const [at, plan] of PLANS.slice(0, count).entries()) {
    if (at > 0) {
      const before = (await h.tmux.reported(sessionId))?.conversation;
      await h.send(sessionId, "/clear");
      await eventually(async () =>
        expect((await h.tmux.reported(sessionId))?.conversation).not.toBe(before),
      );
    }
    await say(sessionId, plan);
    await eventually(async () =>
      expect((await h.tmux.reported(sessionId))?.transcript).toBeTruthy(),
    );
    await pause(500); // k-factory's poll keeps what was reported
  }
  return sessionId;
}

/** Two conversations at Grill, each with its own last reply, the first cleared away. */
const twoConversations = (page: Page) => conversations(page, 2);

test("two conversations at one Stage show their own last replies and how each ended (ticket 267)", async ({
  page,
}) => {
  const { sheet } = await recovering(page, await twoConversations(page));
  const rows = sheet.getByRole("region", { name: "Conversations" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Made-up reply to: try the plan with a drawer");
  await expect(rows.nth(0)).toContainText("Closed");
  await expect(rows.nth(1)).toContainText("Made-up reply to: keep the plan with tabs");
  await expect(rows.nth(1)).toContainText("Cleared");
});

test("tapping a conversation reads it, with Carry on at its foot, and Back returns to Recover (ticket 267)", async ({
  page,
}) => {
  const { sheet } = await recovering(page, await twoConversations(page));
  const older = sheet
    .getByRole("region", { name: "Conversations" })
    .getByRole("listitem")
    .nth(1);
  await older.getByRole("link").click();

  const reading = page.getByRole("region", { name: "Reading view" });
  await expect(reading).toContainText("keep the plan with tabs");
  await expect(reading).toContainText("Made-up reply to: keep the plan with tabs");
  await expect(reading).not.toContainText("try the plan with a drawer");
  await expect(page.getByRole("textbox")).toHaveCount(0); // read only: nothing to send
  await expect(page.getByRole("button", { name: "Carry on" })).toBeInViewport();

  await page.goBack();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Recover" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/i\/[^/]+\/recover$/);
});

test("Back from Recover shows the Idea's details, and Back again closes the sheet (ticket 267)", async ({
  page,
}) => {
  const { sheet } = await recovering(page);
  await expect(page).toHaveURL(/\/i\/[^/]+\/recover$/);

  await page.goBack();
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);

  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
});

test("Recover's own arrow and the phone's Back agree (ticket 267)", async ({ page }) => {
  const { sheet } = await recovering(page);
  await sheet.getByRole("button", { name: "Back to the Idea" }).click();
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await expect(page).toHaveURL(/\/w\/[^/]+\/i\/[^/]+$/);
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
});
