import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * #89 on the phone: an Idea changed while GitHub can't be reached says Not synced yet until a
 * sync pushes it, and one whose edit GitHub overruled says what wasn't applied.
 */
let h: Harness;
let ws: string;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  ws = (await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project }))
    .body.id;
});

test.afterEach(async () => {
  await h.close();
});

const sync = () => h.api("POST", `/api/workspaces/${ws}/sync`);
const offline = () => writeFileSync(join(h.project, "gh-silent"), "");
async function online() {
  await sync();
  rmSync(join(h.project, "gh-silent"), { force: true });
}

/** An Idea whose Issue has opened and been read. */
async function added(): Promise<string> {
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
  return body.id;
}

/** The page coming back from the background, which syncs. */
const comeBack = (page: Page) =>
  page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

test("an edit made offline says Not synced yet until GitHub is back", async ({
  page,
}) => {
  const id = await added();
  offline();
  await h.api("PATCH", `/api/ideas/${id}`, { title: "Dark theme" });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Dark theme", exact: true });
  await expect(chip).toHaveAccessibleDescription(/Not synced yet/);
  await chip.click();
  await expect(
    page
      .getByRole("dialog")
      .getByText("Not synced yet: GitHub gets this change on the next sync"),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await online();
  await comeBack(page);
  await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
});

test("a notes edit that GitHub overruled says so, with the board's text, until dismissed", async ({
  page,
}) => {
  const id = await added();
  offline();
  await h.api("PATCH", `/api/ideas/${id}`, { notes: "Use the OS setting" });
  editIssue(h.project, 41, (issue) => {
    issue.body = "## Spec";
  });
  await online();
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toHaveAccessibleDescription(/A change wasn't applied/);
  await chip.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByLabel("Notes")).toHaveValue("## Spec");
  // A warning, nothing failed: announced politely (ticket 474, design language 3.2).
  const note = sheet.getByRole("status").filter({ hasText: "wasn't applied" });
  await expect(note).toContainText(
    "Your notes edit wasn't applied: the Issue's body changed on GitHub first",
  );
  await expect(note).toContainText("Use the OS setting");
  await note.getByRole("button", { name: "Keep GitHub's" }).click();
  await expect(note).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(chip).not.toHaveAccessibleDescription(/A change wasn't applied/);
});
