import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** #90 on the phone: an Idea's tickets show as a checklist, and its card counts them. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("an Idea's tickets show as a checklist, done, open and waiting", async ({
  page,
}) => {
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
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toContainText("1 of 3 done");
  await expect(chip).toHaveAccessibleDescription(/1 of 3 tickets done/);

  await chip.click();
  const list = page.getByRole("dialog").getByRole("list", { name: "Tickets" });
  const items = list.getByRole("listitem");
  await expect(items).toHaveCount(3);
  // Each row is shadcn's own Item (principle 11), not a hand-built one.
  await expect(list.locator('[data-slot="item"][role="listitem"]')).toHaveCount(3);
  await expect(items.nth(0)).toHaveAccessibleName(/Write colour tokens, done/);
  await expect(items.nth(1)).toHaveAccessibleName(/Add a theme switch, open/);
  await expect(items.nth(2)).toHaveAccessibleName(
    `Document the setting, waits on #${sw} Add a theme switch`,
  );
  await expect(items.nth(2)).toContainText(`Waits on #${sw}`);
  await expect(
    items.nth(1).getByRole("link", { name: `#${sw} on GitHub` }),
  ).toHaveAttribute("href", `https://github.com/example/project/issues/${sw}`);
});

test("an Idea with no tickets shows no checklist or count", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toBeVisible();
  await expect(chip).not.toContainText("done");
  await chip.click();
  await expect(
    page.getByRole("dialog").getByRole("list", { name: "Tickets" }),
  ).toHaveCount(0);
});
