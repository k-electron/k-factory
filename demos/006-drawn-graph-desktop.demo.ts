/** PROTOTYPE (#76, throwaway): the drawn-graph variants on a desktop, and beside the terminal. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";
import { mouseDrag } from "./prototype-drag.ts";

const size = { width: 1280, height: 800 };
test.use({
  viewport: size,
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
  video: { mode: "on", size },
});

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
  if (!stageName) return idea.body.id;
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  return idea.body.id;
}

const card = (page: Page, title: string) => page.locator(`[data-idea="${title}"]`);
const stage = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const log = (page: Page) =>
  page.getByText("Prototype: moves stay in this page").locator("..");

test("Drawn graph prototype on a desktop", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const wsId = ws.body.id;
  await ideaAt(wsId, "Offline drafts");
  await ideaAt(wsId, "Fix the typo in the header", "Grill");
  const dark = await ideaAt(wsId, "Dark mode", "Review");
  await ideaAt(wsId, "Share links", "Spec");

  await page.goto(`${h.base}/w/${wsId}?variant=A`);
  await chapter(
    page,
    "Prototype on a desktop",
    "The same graph, left to right, dragged with the mouse",
  );
  await spotlight(
    page.locator("svg").first(),
    "Forward arrows run between boxes; skips arc above, back moves below",
  );
  await mouseDrag(page, card(page, "Fix the typo in the header"), stage(page, "Build"));
  await spotlight(log(page), 'Took the Route "Small fix" to Build');

  await tap(page.getByRole("button", { name: "Next variant" }));
  await spotlight(
    page.locator("[data-prototype-switcher]"),
    "The bar at the bottom flips between variants",
  );
  await mouseDrag(page, card(page, "Dark mode"), stage(page, "Build"));
  await spotlight(log(page), "Metro line: a back move from Review to Build");

  const session = (await h.state()).sessions.find((s) => s.ideaId === dark);
  expect(session).toBeTruthy();
  await page.goto(`${h.base}/s/${session?.id}?variant=A`);
  await chapter(page, "Beside the terminal", "The graph runs top to bottom in the panel");
  await spotlight(
    page.getByRole("region", { name: "Pipeline" }),
    "The flow graph beside the Session",
  );
  await mouseDrag(page, card(page, "Share links"), stage(page, "Tickets"));
  await spotlight(log(page), "Dragging works in the panel too");
  await page.goto(`${h.base}/s/${session?.id}?variant=B`);
  await spotlight(
    page.getByRole("region", { name: "Pipeline" }),
    "The metro line fits the narrow panel best",
  );
});
