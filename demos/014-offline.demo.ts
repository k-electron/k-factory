import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #89: board changes made while GitHub is away wait, marked, and reach it once it is back. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** The phone coming back from the background, which makes the board sync. */
const comeBack = (page: Page) =>
  page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

test("Working offline and catching up", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const sync = () => h.api("POST", `/api/workspaces/${ws}/sync`);
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Dark mode",
    notes: "Follow the system",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  await sync();
  await page.goto(`${h.base}/w/${ws}`);

  await chapter(page, "GitHub can't be reached", "Edit the Idea anyway");
  writeFileSync(join(h.project, "gh-silent"), "");
  await h.api("PATCH", `/api/ideas/${body.id}`, {
    title: "Dark theme",
    notes: "Use the OS setting",
  });
  await sync();
  const chip = page.getByRole("button", { name: "Dark theme", exact: true });
  await expect(chip).toHaveAccessibleDescription(/Not synced yet/);
  await spotlight(chip, "Kept on the board, marked Not synced yet");

  await chapter(page, "Meanwhile an agent writes the spec", "Into the Issue's body");
  editIssue(h.project, 41, (issue) => {
    issue.body = "## Spec\nFollow the OS setting, with a manual override";
  });
  rmSync(join(h.project, "gh-silent"), { force: true });
  await comeBack(page);
  await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
  await spotlight(chip, "Back online: the new title reached GitHub");
  await chip.click();
  const note = page.getByRole("dialog").getByRole("alert");
  await expect(note).toBeVisible();
  await spotlight(note, "GitHub's spec is kept; your notes edit is shown, not lost");
  await note.getByRole("button", { name: "Dismiss" }).click();
  await expect(note).toHaveCount(0);
});
