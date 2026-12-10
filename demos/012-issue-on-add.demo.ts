import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { readRepo } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto } from "./lib.ts";

/** #86: adding an Idea opens its Issue on GitHub at once, labelled idea. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Adding an Idea opens its Issue", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(page, "Add an Idea", "Its GitHub Issue opens straight away");
  const field = page.getByLabel("New Idea");
  await typeInto(field, "Dark mode");
  await tap(page.getByRole("button", { name: "Add Idea" }));
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await spotlight(chip, "Still in the Idea queue, not on any Stage yet");

  await tap(chip);
  const issue = page.getByLabel("Issue", { exact: true });
  await expect(issue).toHaveValue("#41");
  const [opened] = readRepo(h.project).issues;
  await spotlight(
    issue,
    `Issue #${opened?.number} on GitHub, labelled "${opened?.labels.join(", ")}"`,
  );
});
