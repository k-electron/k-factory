import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #95 (#98, #99): Matt's Flows, each its own coloured Metro line; chips carry their colour. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** Adds an Idea called `title`, moved to `stageName` when there is one. */
async function ideaAt(wsId: string, title: string, stageName?: string) {
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${wsId}/ideas`, {
    title,
  });
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  if (stage) await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage.id });
}

const stop = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const flows = (page: Page) => page.getByRole("tablist", { name: "Flows" });
const tab = (page: Page, name: RegExp) => flows(page).getByRole("tab", { name });

test("Flows as coloured Metro lines", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const wsId = ws.body.id;
  await ideaAt(wsId, "Which database?", "Decide");
  await ideaAt(wsId, "Plugin system", "Chart");
  await ideaAt(wsId, "Dark mode", "Review");
  await ideaAt(wsId, "Search", "Grill");
  await ideaAt(wsId, "Crash on save");
  await page.goto(`${h.base}/w/${wsId}`);

  await chapter(page, "Flows", "Each of Matt's flows is its own coloured line");
  await spotlight(flows(page), "Pick a Flow by its colour; the number is its Ideas");
  await spotlight(stop(page, "Idea queue"), "New Ideas wait in the queue, uncoloured");
  await spotlight(
    stop(page, "Grill").getByRole("button", { name: "Search", exact: true }),
    "A chip's dot is its Flow's colour",
  );
  await spotlight(
    stop(page, "Spec"),
    "Grill's line: Grill, Spec, Tickets, Build, Review, Retro",
  );

  await tap(tab(page, /Wayfinder/));
  await spotlight(
    stop(page, "Chart"),
    "Wayfinder charts a map for a big Idea, then works it",
  );
  await tap(tab(page, /Decide/));
  await spotlight(
    stop(page, "Decide"),
    "Decide is one grilling on one decision, with grill-with-docs",
  );

  await chapter(page, "Changing lines", "A Route can take an Idea onto another Flow");
  await tap(tab(page, /Grill/));
  await tap(stop(page, "Grill").getByRole("button", { name: "Search", exact: true }));
  const tooBig = page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button")
    .filter({ hasText: "Too big: chart a map" });
  await spotlight(tooBig, "Too big for one session: chart a map");
  await tap(tooBig);
  await expect(page).toHaveURL(/\/s\//);
  await tap(page.getByRole("button", { name: "Back" }));
  await expect(tab(page, /Wayfinder/)).toHaveAttribute("aria-selected", "true");
  await spotlight(
    stop(page, "Chart").getByRole("button", { name: "Search", exact: true }),
    "Search is on Wayfinder now, purple",
  );

  await chapter(page, "Delete", "Deleting an Idea is in its sheet, and asks first");
  await tap(stop(page, "Chart").getByRole("button", { name: "Search", exact: true }));
  const remove = page.getByRole("dialog").getByRole("button", { name: "Delete Idea" });
  await spotlight(remove, "Delete asks before it goes");
});
