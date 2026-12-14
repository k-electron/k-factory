import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

async function workspace() {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  return ws.body.id;
}

test("an Idea added on GitHub appears on the board when the Workspace opens", async ({
  page,
}) => {
  const id = await workspace();
  addIssue(h.project, { title: "Offline mode" });
  await page.goto(`${h.base}/w/${id}`);
  await expect(
    page.getByRole("button", { name: "Offline mode", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("status", { name: "GitHub" })).toHaveText(
    "Read GitHub just now",
  );
});

test("a change on GitHub reaches an open board when the page comes back", async ({
  page,
}) => {
  const id = await workspace();
  const number = addIssue(h.project, { title: "Offline mode" });
  await page.goto(`${h.base}/w/${id}`);
  await expect(
    page.getByRole("button", { name: "Offline mode", exact: true }),
  ).toBeVisible();
  editIssue(h.project, number, (issue) => {
    issue.title = "Offline sync";
  });
  // The page coming back from the background, as when the phone is unlocked.
  await page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await expect(
    page.getByRole("button", { name: "Offline sync", exact: true }),
  ).toBeVisible();
});

test("an Issue whose stage label names no Stage waits in the queue, flagged", async ({
  page,
}) => {
  const id = await workspace();
  addIssue(h.project, { title: "Offline mode", labels: ["idea", "stage:polish"] });
  await page.goto(`${h.base}/w/${id}`);
  const chip = page.getByRole("button", { name: "Offline mode", exact: true });
  await expect(chip).toHaveAccessibleDescription(/stage:polish names no Stage/);
  await chip.click();
  await expect(
    page
      .getByRole("dialog")
      .getByText(
        "Its Issue's label stage:polish names no Stage, so it waits in the Idea queue",
      ),
  ).toBeVisible();
});

test("with no GitHub repo the Workspace says its state stays on the Host", async ({
  page,
}) => {
  writeFileSync(join(h.project, "no-github"), "");
  const id = await workspace();
  await page.goto(`${h.base}/w/${id}`);
  await expect(page.getByRole("status", { name: "GitHub" })).toHaveText(
    "No GitHub repo: this Workspace's state stays on the Host",
  );
});

test("a failed read says why on the board", async ({ page }) => {
  writeFileSync(join(h.project, "gh-silent"), "");
  const id = await workspace();
  await page.goto(`${h.base}/w/${id}`);
  await expect(page.getByRole("status", { name: "GitHub" })).toHaveText(
    "Couldn't read GitHub: gh couldn't read the Issues and gave no reason",
  );
});

test("a stage label and closing on GitHub move the Idea on the phone board", async ({
  page,
}) => {
  const id = await workspace();
  const number = addIssue(h.project, { title: "Offline mode" });
  await page.goto(`${h.base}/w/${id}`);
  await expect(
    page.getByRole("button", { name: "Offline mode", exact: true }),
  ).toBeVisible();
  editIssue(h.project, number, (issue) => {
    issue.labels = ["idea", "stage:spec"];
  });
  await page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await expect(
    page
      .getByRole("region", { name: "Spec" })
      .getByRole("button", { name: "Offline mode", exact: true }),
  ).toBeVisible();
  editIssue(h.project, number, (issue) => {
    issue.state = "closed";
    issue.stateReason = "not_planned";
  });
  await page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  await expect(
    page
      .getByRole("region", { name: "Spec" })
      .getByRole("button", { name: "Offline mode", exact: true }),
  ).toHaveCount(0);
});
