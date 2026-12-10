import { resolve } from "node:path";
import { type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/**
 * #83: a new install starts on Matt Pocock's full AI-DLC, with its Routes. Updated for the
 * Flows board (#95): the Stages are stops on each Flow's line.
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

const stageRegion = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const flowTab = (page: Page, name: RegExp) =>
  page.getByRole("tablist", { name: "Flows" }).getByRole("tab", { name });

test("The AI-DLC Pipeline", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(page, "AI-DLC Pipeline", "Matt Pocock's full flow, out of the box");
  await spotlight(
    stageRegion(page, "Grill"),
    "After grilling: on to Spec, or a prototype, a map, or straight to Build",
  );
  await spotlight(
    stageRegion(page, "Review"),
    "Review is your look at the PR: merged goes to Retro",
  );
  await spotlight(stageRegion(page, "Retro"), "Retro looks back, then finishes the Idea");
  await tap(flowTab(page, /Wayfinder/));
  await spotlight(
    stageRegion(page, "Wayfind"),
    "Wayfind works a map for big, foggy Ideas",
  );
  await tap(flowTab(page, /Prototype/));
  await spotlight(
    stageRegion(page, "Prototype"),
    "A prototype answers a question, then goes back to grilling",
  );
  await tap(flowTab(page, /Diagnose/));
  await spotlight(
    stageRegion(page, "Diagnose"),
    "A bug starts at Diagnose, and goes to Review once fixed",
  );

  await chapter(page, "Settings", "Every default stays yours to edit");
  await page.goto(`${h.base}/settings`);
  const review = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: /Review$/ }) });
  await review.scrollIntoViewIfNeeded();
  await spotlight(
    review.getByRole("textbox", { name: "Prompt", exact: true }),
    "Review's Prompt walks you through the PR, then writes its body with /pr",
  );
});
