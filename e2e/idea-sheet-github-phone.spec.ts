import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { gitEnv } from "../src/server/git-env.ts";
import { addPull, editPull } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 456 (#179, Storyboard 5, steps 2 and 4): the Idea sheet shows the branch and the pull
 * request that closes its Issue under On GitHub, the PR's state in words, each row a link to
 * GitHub in a new tab; an Idea no PR closes shows no On GitHub rows but its Issue's, and its
 * worktree's branch once it has one (ticket 655).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Export to CSV", whose Issue is #41. */
async function exporting(): Promise<string> {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Export to CSV",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  return ws;
}

async function openSheet(page: Page, ws: string) {
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Export to CSV", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Export to CSV" })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

test("an Idea whose Issue a PR closes shows its branch and PR, each a link to GitHub", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const ws = await exporting();
  const pr = addPull(h.project, {
    title: "Export to CSV",
    branch: "export/csv",
    body: "Closes #41",
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const sheet = await openSheet(page, ws);

  const github = sheet.getByRole("region", { name: "On GitHub" });
  const branch = github.getByRole("link", { name: /^Branch export\/csv/ });
  await expect(branch).toHaveAttribute(
    "href",
    "https://github.com/example/project/tree/export/csv",
  );
  await expect(branch).toHaveAttribute("target", "_blank");
  const pull = github.getByRole("link", { name: new RegExp(`^PR #${pr}, open`) });
  await expect(pull).toHaveAttribute(
    "href",
    `https://github.com/example/project/pull/${pr}`,
  );
  await expect(pull).toHaveAttribute("target", "_blank");
  await expect(pull).toContainText(`PR #${pr}`);
  await expect(pull).toContainText("Open");

  // Storyboard 5's first screen holds the evidence on a 390 x 844 phone.
  const box = await pull.boundingBox();
  expect(box && box.y + box.height <= 844).toBe(true);

  // The PR's state follows GitHub's on the next sync, in words.
  editPull(h.project, pr, (each) => {
    each.state = "closed";
    each.merged = true;
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await expect(github.getByRole("link", { name: /^PR #\d+, merged/ })).toContainText(
    "Merged",
  );
});

test("the PR's row says how its checks stand, after its state", async ({ page }) => {
  // Ticket 657: in words, failing in the danger colour; no checks show nothing.
  const ws = await exporting();
  const pr = addPull(h.project, {
    title: "Export to CSV",
    branch: "export/csv",
    body: "Closes #41",
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const sheet = await openSheet(page, ws);
  const github = sheet.getByRole("region", { name: "On GitHub" });
  const pull = github.getByRole("link", { name: new RegExp(`^PR #${pr}, open, on`) });
  await expect(pull).toBeVisible();
  await expect(pull).not.toContainText("Checks");

  const check = (status: string, conclusion: string | null = null) => ({
    name: "check",
    status,
    conclusion,
  });
  editPull(h.project, pr, (each) => {
    each.checks = [check("completed", "success")];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const passing = github.getByRole("link", {
    name: `PR #${pr}, open, checks passing, on GitHub`,
  });
  await expect(passing).toContainText("Checks passing");

  editPull(h.project, pr, (each) => {
    each.checks = [check("in_progress")];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await expect(
    github.getByRole("link", { name: `PR #${pr}, open, checks running, on GitHub` }),
  ).toContainText("Checks running");

  editPull(h.project, pr, (each) => {
    each.checks = [check("completed", "failure"), check("completed", "cancelled")];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const failing = github.getByRole("link", {
    name: `PR #${pr}, open, 2 checks failing, on GitHub`,
  });
  const words = failing.getByText("2 checks failing");
  await expect(words).toBeVisible();
  await expect(words).toHaveClass(/text-status-danger/);
});

test("an Idea with no PR shows only its Issue's row On GitHub", async ({ page }) => {
  const ws = await exporting();
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  const sheet = await openSheet(page, ws);
  await expect(sheet.getByRole("group", { name: "Routes" })).toBeVisible();
  const github = sheet.getByRole("region", { name: "On GitHub" });
  await expect(github.getByRole("link", { name: /^Issue #\d+, / })).toBeVisible();
  await expect(github.getByRole("link")).toHaveCount(1);
});

test("an Idea with a worktree shows its branch On GitHub before any PR, as plain text (ticket 655)", async ({
  page,
}) => {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: h.project, encoding: "utf8", env: gitEnv() });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test Owner");
  git("config", "user.email", "owner@example.invalid");
  writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
  git("add", ".");
  git("commit", "-q", "-m", "Start");
  const ws = await exporting();
  const idea = (await h.state()).ideas[0];
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  await h.api("POST", `/api/ideas/${idea?.id}/moves`, { to: grill?.id });
  await eventually(async () =>
    expect((await h.state()).ideas[0]?.branch).toBe("worktree-idea-41-export-to-csv"),
  );
  const sheet = await openSheet(page, ws);
  const github = sheet.getByRole("region", { name: "On GitHub" });
  await expect(github.getByText("Branch worktree-idea-41-export-to-csv")).toBeVisible();
  // Not on GitHub until the Session's agent pushes it, so no link.
  await expect(github.getByRole("link")).toHaveCount(1);
});
