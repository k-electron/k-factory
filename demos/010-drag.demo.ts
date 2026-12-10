import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, holdAndDrag, installOverlay, spotlight, tap } from "./lib.ts";

/** #96: drag an Idea chip along its Metro line; hold it a moment on a phone. */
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
const pill = (page: Page, name: string) => stop(page, name).locator("[data-stop]");
const chip = (page: Page, title: string) =>
  page.getByRole("button", { name: title, exact: true });
const tab = (page: Page, name: RegExp) =>
  page.getByRole("tablist", { name: "Flows" }).getByRole("tab", { name });

test("Drag Ideas along the Metro lines", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const wsId = ws.body.id;
  await ideaAt(wsId, "Dark mode", "Review");
  await ideaAt(wsId, "Search", "Grill");
  await ideaAt(wsId, "Crash on save");
  await page.goto(`${h.base}/w/${wsId}`);

  await chapter(page, "Drag", "Hold a chip a moment, then carry it to a stop");
  await spotlight(chip(page, "Dark mode"), "No handle: the chip itself is what you drag");
  await holdAndDrag(
    chip(page, "Dark mode"),
    pill(page, "Build"),
    "The stops it can reach light up; it says what the drop does",
  );
  await expect(
    stop(page, "Build").getByRole("button", { name: "Dark mode" }),
  ).toBeVisible();
  await spotlight(
    stop(page, "Build"),
    "It took the Changes requested Route, and the page stayed on the board",
  );

  await chapter(page, "Start a Flow", "Drop a queued Idea on a line to start that Flow");
  await tap(tab(page, /Diagnose/));
  await holdAndDrag(
    chip(page, "Crash on save"),
    pill(page, "Diagnose"),
    "Start Diagnose: the chip turns red",
  );
  await expect(
    stop(page, "Diagnose").getByRole("button", { name: "Crash on save" }),
  ).toBeVisible();
  await spotlight(stop(page, "Diagnose"), "Now on the Diagnose line");

  await chapter(page, "A tap still opens it", "A quick tap opens the Idea's sheet");
  await ideaAt(wsId, "Export to CSV");
  await tap(chip(page, "Export to CSV"));
  await spotlight(
    page.getByRole("dialog").getByRole("group", { name: "Routes" }),
    "Without dragging, the sheet offers each Flow to start",
  );
});
