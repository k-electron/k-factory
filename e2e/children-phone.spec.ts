import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** #91 on the phone: child Ideas name their parent, the parent counts them, a blocked one is locked. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a parent counts its children, and a blocked child is locked", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Search",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const index = addIssue(h.project, {
    title: "Which index?",
    labels: ["wayfinder:grilling"],
  });
  const ranking = addIssue(h.project, {
    title: "How should results rank?",
    labels: ["wayfinder:grilling"],
    blockedBy: [index],
  });
  const others = addIssue(h.project, {
    title: "How do others rank?",
    labels: ["wayfinder:research"],
    state: "closed",
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [index, ranking, others];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await h.api("POST", `/api/workspaces/${ws}/sync`);

  await page.goto(`${h.base}/w/${ws}`);
  const parent = page.getByRole("button", { name: "Search", exact: true });
  await expect(parent).toContainText("1 of 3 children done");
  await expect(parent).toHaveAccessibleDescription(/1 of 3 children done/);

  const child = page.getByRole("button", {
    name: "How should results rank?",
    exact: true,
  });
  await expect(child).toContainText("Search");
  await expect(child).toHaveAccessibleDescription(/Child of Search/);
  await expect(child).toHaveAccessibleDescription(
    new RegExp(`Waits on #${index} Which index\\?`),
  );

  await child.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("status").filter({ hasText: "Waits on" })).toContainText(
    `Waits on #${index} Which index?`,
  );
  await expect(
    sheet.getByRole("combobox", { name: "Move to: moves the Idea" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");

  await parent.click();
  await expect(page.getByRole("dialog")).toContainText("2 children are still open");
});
