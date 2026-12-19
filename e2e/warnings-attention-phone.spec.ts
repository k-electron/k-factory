import { renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import { editIssue } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { worldOf } from "./storyboard-world.ts";

/**
 * Ticket 474 (#182, design language 1.1): danger means work failed or stopped. A warning, where
 * nothing failed and the Owner has something to look at soon, is drawn in the attention colour:
 * GitHub out of reach, a board change GitHub kept its own value over, a Workspace whose folder
 * is missing. Phone first.
 */
test.describe.configure({ timeout: 90_000 });

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Whether `locator` is drawn in the attention colour, not danger's. */
async function inAttention(locator: Locator) {
  const page = locator.page();
  const attention = await computedColour(page, "var(--status-attention)");
  const danger = await computedColour(page, "var(--status-danger)");
  const colour = await locator.evaluate((element) => getComputedStyle(element).color);
  expect(colour).not.toBe(danger);
  expect(colour).toBe(attention);
}

test("GitHub out of reach and a change it didn't apply read in the attention colour", async ({
  page,
}) => {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const dark = await world.idea(alpha, "Dark mode");
  await world.synced();
  const issue = Number(
    (await h.state()).ideas.find((each) => each.id === dark)?.issue?.slice(1),
  );
  writeFileSync(join(h.project, "gh-silent"), "");
  await h.api("PATCH", `/api/ideas/${dark}`, { notes: "Follow the system setting" });
  editIssue(h.project, issue, (each) => {
    each.body = "## Spec";
  });
  await h.api("POST", `/api/workspaces/${alpha}/sync`);

  await page.goto(`${h.base}/w/${alpha}`);
  const line = page.getByRole("status", { name: "GitHub" });
  await expect(line).toContainText(/GitHub/);
  await expect(line.locator("svg.lucide-cloud-alert")).toBeVisible();
  await inAttention(line);

  // GitHub back: the edit made meanwhile clashes with the Issue's, and GitHub's is kept.
  rmSync(join(h.project, "gh-silent"), { force: true });
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  const chip = page.getByRole("button", { name: /Dark mode/ });
  const mark = chip.locator("svg.lucide-triangle-alert");
  await expect(mark).toBeVisible();
  await inAttention(mark);

  await chip.click();
  const note = page.getByRole("status").filter({ hasText: "wasn't applied" });
  await expect(note).toBeVisible();
  await inAttention(note.locator("svg.lucide-triangle-alert"));
});

test("a Missing Workspace's badge reads in the attention colour", async ({ page }) => {
  const world = worldOf(h);
  await world.workspace("beta");
  renameSync(join(h.root, "projects", "beta"), join(h.root, "moved-away"));
  await page.goto(h.base);
  const badge = page.getByText("Missing", { exact: true });
  await expect(badge).toBeVisible();
  await inAttention(badge);

  // The Design page's Missing is the same badge (ticket 836): its wash, its words, its icon.
  const look = (locator: Locator) =>
    locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        colour: style.color,
        icon: element.querySelector("svg")?.getAttribute("class") ?? "",
      };
    });
  const home = await look(badge);
  await page.goto(`${h.base}/settings/design`);
  const specimen = page
    .getByRole("region", { name: "2.2 Status and feedback", exact: true })
    .getByText("Missing", { exact: true });
  await expect(specimen).toBeVisible();
  expect(await look(specimen)).toEqual(home);
  expect(home.icon).toContain("lucide-folder-x");
});
