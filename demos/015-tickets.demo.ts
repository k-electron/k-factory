import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #90: an Idea's tickets, the sub-issues of its Issue, show as a checklist on the phone. */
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

test("An Idea's tickets as a checklist", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Dark mode",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const tokens = addIssue(h.project, {
    title: "Write colour tokens",
    labels: [],
    state: "closed",
  });
  const sw = addIssue(h.project, { title: "Add a theme switch", labels: [] });
  const docs = addIssue(h.project, {
    title: "Document the setting",
    labels: [],
    blockedBy: [sw],
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [tokens, sw, docs];
  });
  await page.goto(`${h.base}/w/${ws}`);

  await chapter(page, "Tickets come from GitHub", "The sub-issues of the Idea's Issue");
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toContainText("1 of 3 done");
  await spotlight(chip, "The card counts them: 1 of 3 done");

  await chip.click();
  const list = page.getByRole("dialog").getByRole("list", { name: "Tickets" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await list.scrollIntoViewIfNeeded();
  await spotlight(list, "In GitHub's order: done, open, and one waiting");
  await spotlight(
    list.getByRole("listitem").nth(2),
    `Locked until #${sw} closes, which it names`,
  );

  await chapter(page, "An agent closes a ticket", "On GitHub");
  editIssue(h.project, sw, (issue) => {
    issue.state = "closed";
  });
  await page.keyboard.press("Escape");
  await comeBack(page);
  await expect(chip).toContainText("2 of 3 done");
  await spotlight(chip, "The next sync ticks it: 2 of 3 done");
  await chip.click();
  await expect(list.getByRole("listitem").nth(2)).toHaveAccessibleName(
    "Document the setting, open",
  );
  await spotlight(list, "The last ticket is no longer waiting");
});
