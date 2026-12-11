import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto, webDir } from "./lib.ts";

/**
 * Spec 196: a Workspace that hasn't had Matt's skills set up offers it. Set up opens Skills
 * setup's Workspace Session with `/setup-matt-pocock-skills` typed and left for the Owner to
 * send; once setup has written its marks, the offer is gone. Not now hides it on every Device,
 * and the Workspace settings sheet keeps Set up.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
  write(
    join(h.claudeConfigDir, "skills", "setup-matt-pocock-skills", "SKILL.md"),
    "---\nname: setup-matt-pocock-skills\n---\n",
  );
});

test.afterEach(async () => {
  await h.close();
});

function write(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

const offer = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Set up Matt's skills for this repo" });

test("Matt's skills setup", async ({ page }) => {
  await page.goto(`${h.base}/`);

  await chapter(page, "A new Workspace", "Its repo hasn't been set up for Matt's skills");
  await tap(page.getByRole("button", { name: "New Workspace" }).first());
  await typeInto(page.getByLabel("Folder"), h.project);
  await tap(page.getByRole("button", { name: "Create Workspace" }));
  await expect(offer(page)).toBeVisible();
  await spotlight(offer(page), "Its page offers setup, sliding in over the board");

  await chapter(page, "Set up", "The command is typed, and you send it");
  await tap(offer(page).getByRole("button", { name: "Set up", exact: true }));
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");
  await spotlight(
    page.locator(".xterm-rows"),
    "Skills setup's Session, in the Workspace's folder, waiting for you",
  );

  // What the skill leaves once it has run: the heading and the issue tracker doc.
  write(join(h.project, "CLAUDE.md"), "# alpha\n\n## Agent skills\n\nGitHub.\n");
  write(join(h.project, "docs", "agents", "issue-tracker.md"), "# Issue tracker\n");
  const sessionId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await h.send(sessionId, "/exit");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await chapter(page, "Setup is done", "It wrote its config, and the Session exited");
  await tap(page.getByRole("button", { name: "Close", exact: true }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
  await expect(offer(page)).toHaveCount(0);
  await spotlight(page.getByRole("banner"), "Back on the Workspace, the offer is gone");

  await chapter(page, "Not now", "Another Workspace, set up some other day");
  const beta = join(h.root, "projects", "beta");
  mkdirSync(beta, { recursive: true });
  const { body } = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: beta,
  });
  await page.goto(`${h.base}/w/${body.id}`);
  await expect(offer(page)).toBeVisible();
  await tap(offer(page).getByRole("button", { name: "Not now" }));
  await expect(offer(page)).toHaveCount(0);
  await spotlight(page.getByRole("banner"), "It fades, here and on every Device");
  await tap(page.getByRole("button", { name: "Workspace settings" }));
  const row = page.getByRole("group", { name: "Matt's skills: not set up" });
  await expect(row).toBeVisible();
  await spotlight(row, "Workspace settings keeps Set up until it's done");
});
