import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { editIssue } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { worldOf } from "./storyboard-world.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 364 (Storyboard 13, step 1): a change GitHub overruled shows where the Owner looks
 * first, not only on its Idea's chip. The board's GitHub status line names the Idea, as a link
 * to its sheet, in the attention colour; Home's Workspace card counts it among what needs the
 * Owner. Settled, both read as before.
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

/**
 * Ideas of "alpha" titled `titles`, each with a notes edit made while GitHub was out of reach
 * that the Issue's own body overruled, as ADR 0014 keeps GitHub's. Returns the Workspace's id.
 */
async function overruled(...titles: string[]): Promise<string> {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const ideas = [];
  for (const title of titles) ideas.push(await world.idea(alpha, title));
  await world.synced();
  // Nothing on its way to GitHub first, so the clash below is the only change in question.
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  writeFileSync(join(h.project, "gh-silent"), "");
  const { ideas: all } = await h.state();
  for (const id of ideas) {
    await h.api("PATCH", `/api/ideas/${id}`, { notes: "Follow the system setting" });
    const issue = Number(all.find((each) => each.id === id)?.issue?.slice(1));
    editIssue(h.project, issue, (each) => {
      each.body = "## Spec";
    });
  }
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  rmSync(join(h.project, "gh-silent"), { force: true });
  await h.api("POST", `/api/workspaces/${alpha}/sync`);
  await expect
    .poll(
      async () =>
        (await h.state()).ideas.filter((each) => each.notApplied.length > 0).length,
    )
    .toBe(titles.length);
  return alpha;
}

const githubLine = (page: Page) => page.getByRole("status", { name: "GitHub" });

test("a change that wasn't applied is named on the board's GitHub line, and its link opens the Idea's sheet", async ({
  page,
}) => {
  const alpha = await overruled("Dark mode");
  await page.goto(`${h.base}/w/${alpha}`);
  const line = githubLine(page);
  await expect(line).toHaveText("A change wasn't applied: Dark mode");
  await expect(line.locator("svg.lucide-triangle-alert")).toBeVisible();
  const attention = await computedColour(page, "var(--status-attention)");
  expect(await line.evaluate((element) => getComputedStyle(element).color)).toBe(
    attention,
  );

  const link = line.getByRole("link", { name: "Dark mode" });
  await expect(link).toBeInViewport();
  // A link reads as one without a hover, which a phone has none of.
  expect(
    await link.evaluate(
      (element) =>
        getComputedStyle(element.firstElementChild ?? element).textDecorationLine,
    ),
  ).toContain("underline");
  // A control the Owner taps, so a thumb's target on a phone (design language 1.4).
  expect(tapLength((await link.boundingBox())?.height)).toBeGreaterThanOrEqual(
    TAP_TARGET,
  );
  await link.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/w/${alpha}/i/`));

  // Settled, the line reads GitHub's last read again, back on the board.
  await sheet.getByRole("button", { name: "Keep GitHub's" }).click();
  await expect(sheet.getByRole("button", { name: "Keep GitHub's" })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(line).toHaveText(/^Read GitHub/);
  await expect(line.getByRole("link")).toHaveCount(0);
});

test("two changes that weren't applied are counted, and the first Idea is named", async ({
  page,
}) => {
  const alpha = await overruled("Dark mode", "Share sheet");
  await page.goto(`${h.base}/w/${alpha}`);
  await expect(githubLine(page)).toHaveText("2 changes weren't applied: Dark mode");
});

test("Home's Workspace card says a change wasn't applied, until it is settled", async ({
  page,
}) => {
  const alpha = await overruled("Dark mode");
  await page.goto(h.base);
  const card = page.locator("[data-slot=workspace-card]");
  await expect(card).toContainText("A change wasn't applied");
  // Something needs the Owner, so Home doesn't say nothing does.
  await expect(page.getByText("Nothing needs you.")).toHaveCount(0);

  const dark = (await h.state()).ideas.find((each) => each.title === "Dark mode");
  await h.api("DELETE", `/api/ideas/${dark?.id}/not-applied`);
  await expect(card).not.toContainText("wasn't applied");
  await expect(page.getByText("Nothing needs you.")).toBeVisible();
  // The card still opens the board.
  await card.getByRole("button", { name: "alpha" }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${alpha}`));
});
