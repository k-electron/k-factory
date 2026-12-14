import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { pickFolder } from "./folders.ts";
import { hostNotice } from "./host.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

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
  "The Stages' Prompts use them. Setup asks a few questions in its Session, then writes the skills' config.";

/** The notice's face that shows: it keeps both, the other hidden for its size (ticket 355). */
const shownFace = (page: Page, words: string): Locator =>
  page.getByRole("status").filter({
    has: page.locator('[aria-hidden="false"]').getByText(words, { exact: true }),
  });

const offer = (page: Page): Locator => shownFace(page, TITLE);

/** The offer once Set up has started Skills setup's Session, which still runs (ticket 355). */
const RUNNING = "Skills setup is running";

const running = (page: Page): Locator => shownFace(page, RUNNING);

/** The row in the Workspace settings sheet that keeps the offer, or says how setup stands. */
const settingsRow = (page: Page, name = "Matt's skills: not set up"): Locator =>
  page.getByRole("dialog").getByRole("group", { name });

/** The names of the default (filled) Buttons that show on the page (design language 3.4). */
function defaultButtons(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="button"][data-variant="default"]')]
      .filter((el) => el.checkVisibility({ visibilityProperty: true }))
      .filter((el) => !el.closest('[inert], [aria-hidden="true"]'))
      .map((el) => el.getAttribute("aria-label") || el.textContent?.trim() || ""),
  );
}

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
    expect(tapLength((await button.boundingBox())?.height)).toBeGreaterThanOrEqual(
      TAP_TARGET,
    );
  }

  await offer(page).getByRole("button", { name: "Set up", exact: true }).click();
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skills setup");
  // The terminal, with the command typed and left for the Owner to send.
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");
  const launch = h.launches().at(-1);
  expect(launch?.input ?? "").not.toContain("\r");

  // Back on the board, the offer says setup is under way, and Open Session goes back to it
  // (ticket 355).
  const sessionId = sessionOf(page);
  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(running(page)).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
  await expect(running(page).getByRole("button", { name: "Set up" })).toHaveCount(0);
  await expect(running(page).getByRole("button", { name: "Not now" })).toHaveCount(0);
  const open = running(page).getByRole("button", { name: "Open Session", exact: true });
  await expect(open).toHaveAttribute("data-variant", "outline");
  expect(tapLength((await open.boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );
  // Add Idea is the board's one default again once the offer is answered.
  expect(await defaultButtons(page)).toEqual(["Add Idea"]);
  await open.click();
  await expect(page).toHaveURL(new RegExp(`/s/${sessionId}`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skills setup");
});

test("a new board with the offer has one default Button, Set up; Add Idea waits as outline", async ({
  page,
}) => {
  installSkill();
  await page.goto(await workspaceAt());
  await expect(offer(page)).toBeVisible();
  expect(await defaultButtons(page)).toEqual(["Set up"]);
  await expect(page.getByRole("button", { name: "Add Idea" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
  // Answered by Not now, Add Idea is the default again.
  await offer(page).getByRole("button", { name: "Not now" }).click();
  await expect(offer(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add Idea" })).toHaveAttribute(
    "data-variant",
    "default",
  );
});

test("the offer's words change in place, with no layout shift, as setup starts and ends", async ({
  page,
}) => {
  installSkill();
  const address = await workspaceAt();
  const workspaceId = address.split("/").at(-1) ?? "";
  await page.goto(address);
  await expect(offer(page)).toBeVisible();
  const before = await offer(page).boundingBox();

  // Set up from another Device: this board hears of it and changes its words where they are.
  let sessionId = "";
  const starting = await shiftDuring(page, async () => {
    const { body } = await h.api<{ sessionId: string }>(
      "POST",
      `/api/workspaces/${workspaceId}/skills-setup`,
    );
    sessionId = body.sessionId;
    await expect(running(page)).toBeVisible();
  });
  expect(starting).toBeLessThan(0.001);
  expect((await running(page).boundingBox())?.height).toBeCloseTo(before?.height ?? 0, 0);

  // Setup ends without writing its marks: the offer asks again, in the same place.
  const ending = await shiftDuring(page, async () => {
    await h.send(sessionId, "/exit");
    await expect(offer(page)).toBeVisible({ timeout: 10_000 });
  });
  expect(ending).toBeLessThan(0.001);
  const moved = (await recorded(page)).filter((each) => each.on !== "body");
  expect(outsideTheRule(moved)).toEqual([]);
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
  await page.getByRole("button", { name: "Close Session", exact: true }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(offer(page)).toHaveCount(0);
  await openSettings(page);
  await expect(settingsRow(page)).toHaveCount(0);
  // Settings says it is done where Set up was (ticket 355).
  await expect(settingsRow(page, "Matt's skills: set up")).toBeVisible();
  await expect(
    settingsRow(page, "Matt's skills: set up").locator("svg.lucide-circle-check"),
  ).toBeVisible();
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
  // An outline Button: the sheet has no default (Storyboard 15, ticket 355).
  await expect(
    settingsRow(page).getByRole("button", { name: "Set up", exact: true }),
  ).toHaveAttribute("data-variant", "outline");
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

test("no offer, and no Set up row, without the skill, with the folder missing, or once set up", async ({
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
  await expect(settingsRow(page, "Matt's skills: set up")).toBeVisible();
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
