/** PROTOTYPE (#76, throwaway): three drawn-graph variants on a phone, dragged by press-and-hold. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";
import { touchDrag } from "./prototype-drag.ts";

let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

async function ideaAt(wsId: string, title: string, stageName?: string) {
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${wsId}/ideas`, {
    title,
  });
  if (!stageName) return;
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
}

const card = (page: Page, title: string) => page.locator(`[data-idea="${title}"]`);
const stage = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const log = (page: Page) =>
  page.getByText("Prototype: moves stay in this page").locator("..");

test("Drawn graph prototype on a phone", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const wsId = ws.body.id;
  await ideaAt(wsId, "Offline drafts");
  await ideaAt(wsId, "Fix the typo in the header", "Grill");
  await ideaAt(wsId, "Dark mode", "Review");
  await ideaAt(wsId, "Share links", "Spec");

  await page.goto(`${h.base}/w/${wsId}?variant=A`);
  await chapter(
    page,
    "Prototype: a drawn state machine",
    "Press and hold a card, drag it to a Stage",
  );

  await chapter(
    page,
    "A: Flow graph",
    "Stage boxes with their cards; Routes drawn as arrows",
  );
  await spotlight(stage(page, "Grill"), "Arrows are Routes; a dashed arrow goes back");
  await touchDrag(page, card(page, "Fix the typo in the header"), stage(page, "Build"));
  await expect(
    stage(page, "Build").locator('[data-idea="Fix the typo in the header"]'),
  ).toHaveCount(1);
  await spotlight(
    log(page),
    'Dropped on a Route\'s target: it took the Route "Small fix"',
  );
  await touchDrag(page, card(page, "Share links"), stage(page, "Review"));
  await spotlight(
    log(page),
    "No Route from Spec to Review: still allowed, as a plain move",
  );

  await page.goto(`${h.base}/w/${wsId}?variant=B`);
  await chapter(
    page,
    "B: Metro line",
    "Small stops on a line; Ideas as chips beside them",
  );
  await spotlight(
    page.getByRole("region", { name: "Review", exact: true }),
    "Stops stay small, so the whole graph fits",
  );
  await touchDrag(
    page,
    card(page, "Dark mode"),
    page.getByRole("region", { name: "Build", exact: true }),
  );
  await spotlight(log(page), 'A back move: Review to Build, "Changes requested"');

  await page.goto(`${h.base}/w/${wsId}?variant=C`);
  await chapter(
    page,
    "C: Focus and targets",
    "One Stage at a time; its Routes become big drop targets",
  );
  await tap(page.getByRole("button", { name: /^Review/ }));
  await spotlight(
    page.getByText("Drop on a Route, or on any Stage above").locator(".."),
    "Review's Routes, ready to take a card",
  );
  await touchDrag(
    page,
    card(page, "Dark mode"),
    page.locator('[data-drop="__done"]').last(),
  );
  await spotlight(log(page), "Dropped on Finish: the Idea is Done");
});
