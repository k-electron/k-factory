import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto } from "./lib.ts";

/**
 * The first entry on the demo page (#44): the product as it stood when demos began, toured on
 * a phone from an empty Host to a finished Idea.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Product tour", async ({ page }) => {
  await page.goto(h.base);
  await chapter(
    page,
    "k-factory today",
    "A tour of the product as it stands, on a phone",
  );

  // Workspaces.
  await chapter(page, "Workspaces", "One per project folder on the Host");
  await spotlight(
    page.getByRole("button", { name: "Workspace" }).first(),
    "Open a Workspace for any project folder",
  );
  await tap(page.getByRole("button", { name: "Workspace" }).first());
  await typeInto(page.getByLabel("Folder"), h.project);
  await tap(page.getByRole("button", { name: "Create Workspace" }));
  const card = page.locator('[data-slot="card"]').filter({ hasText: "alpha" });
  await spotlight(
    card,
    "Each Workspace shows its Idea queue and its Pipeline at a glance",
  );
  await tap(card.getByText("alpha").first(), { force: true });

  // The Idea queue.
  await chapter(page, "The Idea queue", "Drop Ideas in as they come");
  const queue = page.getByRole("region", { name: "Idea queue" });
  await typeInto(page.getByLabel("New Idea"), "Dark mode");
  await tap(page.getByRole("button", { name: "Add Idea" }));
  await typeInto(page.getByLabel("New Idea"), "Offline drafts");
  await tap(page.getByRole("button", { name: "Add Idea" }));
  await spotlight(queue, "Ideas wait here until you move them onto the Pipeline");
  await spotlight(
    page.getByRole("region", { name: "Grill" }),
    "The Pipeline: Grill, Spec, Tickets, Build, Review, top to bottom on a phone",
  );

  // The Idea sheet.
  await chapter(page, "An Idea", "Tap one to see everything about it");
  await tap(page.getByRole("button", { name: "Dark mode", exact: true }));
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  await typeInto(sheet.getByLabel("Notes"), "Follow the system setting");
  await spotlight(
    sheet.getByLabel("Notes"),
    "Notes travel with the Idea into every Prompt",
  );
  await spotlight(
    sheet.getByLabel("Issue", { exact: true }),
    "Its GitHub Issue opens when the Idea enters the Pipeline",
  );
  await spotlight(
    sheet.getByLabel("Stage"),
    "Move it from here, or from the Idea's menu",
  );

  // A Move opens a Session.
  await chapter(page, "A Move", "Grill starts a fresh Claude Code Session");
  await tap(sheet.getByLabel("Stage"));
  await tap(page.getByRole("option", { name: "Grill" }));
  await expect(page).toHaveURL(/\/s\//);
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("/grill-with-docs");
  await spotlight(
    page.locator(".xterm"),
    "The Session opens in the project folder with the Grill Prompt typed in, not sent. (This demo runs a stand-in for Claude Code.)",
    4200,
  );
  await spotlight(
    page.getByRole("button", { name: "Escape" }).locator(".."),
    "Keys a phone keyboard lacks: Esc, Tab, ⇧Tab, ^C, arrows and Enter",
  );
  await tap(page.getByRole("button", { name: "Back" }));

  // Back on the Pipeline.
  const grill = page.getByRole("region", { name: "Grill" });
  await expect(grill).toContainText("Dark mode");
  await spotlight(grill, "The Idea now sits at Grill, with its Session running");
  await tap(grill.getByRole("button", { name: "Dark mode", exact: true }));
  await expect(sheet.getByLabel("Issue", { exact: true })).toHaveValue("#41");
  await spotlight(
    sheet.getByLabel("Issue", { exact: true }),
    "Its Issue was opened on the way in",
  );
  await spotlight(
    sheet.getByRole("region", { name: "History" }),
    "History keeps every Move and Session, with a way back into each one",
  );
  await tap(sheet.getByRole("button", { name: "Close" }));

  // Pipeline settings.
  await chapter(
    page,
    "Pipeline settings",
    "Stages, Prompts and launch options for everything",
  );
  await tap(page.getByRole("button", { name: "Back" }));
  await tap(page.getByRole("button", { name: "Pipeline settings" }));
  const stages = page.getByRole("list", { name: "Stages" });
  await spotlight(
    stages.getByRole("listitem").first(),
    "Rename, reorder, add or remove Stages",
  );
  await spotlight(
    page.locator('[id^="stage-prompt-"]').first(),
    "Each Stage's Prompt, editable",
  );
  const fields = page.locator('[data-slot="field"]');
  await spotlight(
    fields.filter({ has: page.getByText("Session policy", { exact: true }) }).first(),
    "Each Stage starts a Fresh Session or Continues the last conversation",
  );
  await spotlight(
    fields.filter({ has: page.getByText("Model", { exact: true }) }).first(),
    "Model, effort and advisor model, per Stage",
  );
  await tap(page.getByRole("button", { name: "Back" }));

  // Workspace overrides.
  await chapter(
    page,
    "Per-Workspace overrides",
    "A Workspace can differ from the defaults",
  );
  await tap(page.getByText("alpha").first(), { force: true });
  await tap(page.getByRole("button", { name: "Workspace settings" }));
  const settings = page.getByRole("dialog", { name: "Workspace settings" });
  await spotlight(
    settings.locator('[data-slot="field"]').filter({ hasText: "Grill" }).first(),
    "Override model, effort or advisor per Stage. Running Sessions keep what they started with",
  );
  await page.keyboard.press("Escape");

  // Done.
  await chapter(
    page,
    "Skipping ahead",
    "Spec, Tickets, Build and Review work like Grill. Here the Idea is already at Retro",
  );
  const state = await h.state();
  const ws = state.workspaces[0];
  const idea = state.ideas.find((i) => i.title === "Dark mode");
  const retro = state.stages.find((s) => s.name === "Retro");
  if (!ws || !idea || !retro) throw new Error("The tour lost its Workspace or Idea");
  await h.api("POST", `/api/ideas/${idea.id}/moves`, { to: retro.id });
  await page.goto(`${h.base}/w/${ws.id}`);
  await tap(
    page
      .getByRole("region", { name: "Retro" })
      .getByRole("button", { name: "Dark mode", exact: true }),
  );
  await spotlight(
    sheet.getByRole("button", { name: "Finish" }),
    "From the last Stage, Finish",
  );
  await tap(sheet.getByRole("button", { name: "Finish" }));
  // Its Grill Session still runs, so Finish asks first (#84).
  await tap(
    page.getByRole("alertdialog").getByRole("button", { name: "Finish", exact: true }),
  );
  await expect(sheet).toContainText("Done ·");
  await tap(sheet.getByRole("button", { name: "Close" }));
  const doneList = page.getByRole("button", { name: /Done/ });
  await spotlight(doneList, "Finished Ideas fold away under Done");
  await tap(doneList);
  await tap(page.getByRole("button", { name: "Dark mode", exact: true }));
  await spotlight(
    sheet.getByRole("region", { name: "History" }),
    "A Done Idea keeps its whole History, and a Move brings it back",
    3400,
  );
});
