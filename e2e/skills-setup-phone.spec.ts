import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { pickFolder } from "./folders.ts";
import { hostNotice } from "./host.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 200: a Workspace that hasn't had Matt's skills set up offers it, as a page notice at
 * the lowest urgency under the TopBar (design language 3.2). Set up opens Skills setup's
 * Workspace Session with its command typed; Not now hides the offer on every Device, and the
 * Workspace settings sheet still offers it until setup is done.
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

const TITLE = "Set up Matt's skills for this repo";
const BODY =
  "The Stages' Prompts use them. Setup asks a few questions in the terminal, then writes the skills' config.";

const offer = (page: Page): Locator =>
  page.getByRole("status").filter({ hasText: TITLE });

/** The row in the Workspace settings sheet that keeps the offer. */
const settingsRow = (page: Page): Locator =>
  page.getByRole("dialog").getByRole("group", { name: "Matt's skills: not set up" });

function write(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/** Puts `/setup-matt-pocock-skills` on the Host, among the Owner's own skills. */
function installSkill() {
  write(
    join(h.claudeConfigDir, "skills", "setup-matt-pocock-skills", "SKILL.md"),
    "---\nname: setup-matt-pocock-skills\n---\n",
  );
}

/** The two marks setup leaves in the folder: the heading and the issue tracker doc. */
function writeMarks(folder = h.project) {
  write(join(folder, "CLAUDE.md"), "# alpha\n\n## Agent skills\n\nGitHub.\n");
  write(join(folder, "docs", "agents", "issue-tracker.md"), "# Issue tracker\n");
}

/** A Workspace on `folder`, made through the API; its page's address. */
async function workspaceAt(folder = h.project): Promise<string> {
  const { body } = await h.api<{ id: string }>("POST", "/api/workspaces", { folder });
  return `${h.base}/w/${body.id}`;
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Workspace settings" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

const sessionOf = (page: Page) => new URL(page.url()).pathname.split("/").at(-1) ?? "";

test("a new Workspace offers setup, and Set up opens its Session with the command typed", async ({
  page,
}) => {
  installSkill();
  await page.goto(h.base);
  await page.getByRole("button", { name: "New Workspace" }).first().click();
  await pickFolder(page.getByRole("dialog"), "projects", "alpha");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");

  await expect(offer(page)).toBeVisible();
  await expect(offer(page)).toContainText(TITLE);
  await expect(offer(page)).toContainText(BODY);
  // Thumb-sized targets on a phone (design language 1.4).
  for (const name of ["Set up", "Not now"]) {
    const button = offer(page).getByRole("button", { name, exact: true });
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  await offer(page).getByRole("button", { name: "Set up", exact: true }).click();
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skills setup");
  // The terminal, with the command typed and left for the Owner to send.
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");
  const launch = h.launches().at(-1);
  expect(launch?.input ?? "").not.toContain("\r");

  // Until setup has run, the offer is still there.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(offer(page)).toBeVisible();
});

test("once setup has written its marks, the offer and its settings row are gone", async ({
  page,
}) => {
  installSkill();
  await page.goto(await workspaceAt());
  await offer(page).getByRole("button", { name: "Set up", exact: true }).click();
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");
  const sessionId = sessionOf(page);

  writeMarks();
  await h.send(sessionId, "/exit");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(offer(page)).toHaveCount(0);
  await openSettings(page);
  await expect(settingsRow(page)).toHaveCount(0);
});

test("Not now hides the offer on every Device, and settings still offers Set up", async ({
  page,
  browser,
}) => {
  installSkill();
  const address = await workspaceAt();
  await page.goto(address);
  await offer(page).getByRole("button", { name: "Not now" }).click();
  await expect(offer(page)).toHaveCount(0);

  // Another Device, and this one after a reload, agree.
  const other = await browser.newContext({
    extraHTTPHeaders: { "Tailscale-User-Login": LOGIN },
  });
  try {
    const otherPage = await other.newPage();
    await otherPage.goto(address);
    await expect(otherPage.getByRole("heading", { level: 1 })).toHaveText("alpha");
    await expect(offer(otherPage)).toHaveCount(0);
  } finally {
    await other.close();
  }
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(offer(page)).toHaveCount(0);

  await openSettings(page);
  await expect(settingsRow(page)).toBeVisible();
  await settingsRow(page).getByRole("button", { name: "Set up", exact: true }).click();
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");
});

test("losing the Host outranks the offer, which comes back sliding in over the page", async ({
  page,
}) => {
  installSkill();
  await page.goto(await workspaceAt());
  await expect(offer(page)).toBeVisible();

  const start = await h.down();
  await expect(hostNotice(page)).toBeVisible();
  // One page notice at a time (design language 3.2).
  await expect(offer(page)).toHaveCount(0);

  const arriving = await shiftDuring(page, async () => {
    await start();
    await expect(hostNotice(page)).toHaveCount(0, { timeout: 10_000 });
    await expect(offer(page)).toBeVisible();
  });
  expect(arriving).toBeLessThan(0.001);

  const moved = (await recorded(page)).filter((each) => each.on === "alert");
  expect(outsideTheRule(moved)).toEqual([]);
  // The offer arrives with a slide and a fade at `open`, and left with only a fade. WebKit
  // reports the Host notice's leaving fade after the offer's arrival has started, so the
  // arrival is found by what it is rather than by being reported last.
  expect(moved).toContainEqual(
    expect.objectContaining({
      properties: expect.arrayContaining(["opacity", "transform"]),
      durationMs: 300,
    }),
  );
  expect(moved.some((each) => each.properties.join() === "opacity")).toBe(true);
});

test("a Session Limited by the plan outranks the offer", async ({ page }) => {
  test.setTimeout(60_000);
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  const now = Math.floor(Date.now() / 1000);
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: 100, resets_at: now + 600 },
      seven_day: { used_percentage: 85, resets_at: now + 86_400 },
    }),
  );
  const sessionId = await openGrillSession(h, page);
  // A reply carries the plan's reading, then the stop on its limit.
  await h.send(sessionId, "one");
  await expect.poll(() => h.screen(sessionId)).toContain("got: one");
  await expect
    .poll(async () => (await h.state()).plan.fiveHour?.usedPercentage ?? null)
    .toBe(100);
  // Only now, so the offer doesn't lie over the queue the Session was opened from.
  installSkill();
  const workspaceId = (await h.state()).workspaces[0]?.id ?? "";
  await page.goto(`${h.base}/w/${workspaceId}`);
  await expect(offer(page)).toBeVisible();

  await h.send(sessionId, "/rate-limit");
  await expect(
    page.getByRole("status").filter({ hasText: "Limited until" }),
  ).toBeVisible();
  // One page notice at a time: the offer waits.
  await expect(offer(page)).toHaveCount(0);
});

test("no offer, and no settings row, without the skill, with the folder missing, or once set up", async ({
  page,
}) => {
  // The skill isn't on the Host.
  await page.goto(await workspaceAt());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(offer(page)).toHaveCount(0);
  await openSettings(page);
  await expect(settingsRow(page)).toHaveCount(0);

  // The folder is missing.
  installSkill();
  const gone = join(h.root, "projects", "beta");
  mkdirSync(gone, { recursive: true });
  const missing = await workspaceAt(gone);
  rmSync(gone, { recursive: true });
  await page.goto(missing);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("beta");
  await expect(offer(page)).toHaveCount(0);

  // The folder was set up already.
  const done = join(h.root, "projects", "gamma");
  writeMarks(done);
  await page.goto(await workspaceAt(done));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("gamma");
  await expect(offer(page)).toHaveCount(0);
  await openSettings(page);
  await expect(settingsRow(page)).toHaveCount(0);
});

test("under reduced motion the offer only fades, in and out", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  installSkill();
  await page.goto(await workspaceAt());
  await expect(offer(page)).toBeVisible();
  const start = await h.down();
  await expect(offer(page)).toHaveCount(0);
  await start();
  await expect(offer(page)).toBeVisible({ timeout: 10_000 });
  await offer(page).getByRole("button", { name: "Not now" }).click();
  await expect(offer(page)).toHaveCount(0);

  const moved = (await recorded(page)).filter((each) => each.on === "alert");
  expect(moved.length).toBeGreaterThan(0);
  for (const { properties, durationMs } of moved) {
    expect(properties).toEqual(["opacity"]);
    expect(durationMs).toBeGreaterThan(0);
  }
});
