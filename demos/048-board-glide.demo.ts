import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import {
  chapter,
  holdAndDrag,
  installOverlay,
  spotlight,
  tap,
  typeInto,
  webDir,
} from "./lib.ts";

/**
 * Ticket 188: Moves on the board glide. A dropped chip waits where it was let go and slides into
 * its slot, its neighbours slide into the room it leaves, a refused drop slides back, a new Idea
 * fades in, and a Flow tab's line fades in. Recorded with motion on.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

const stop = (page: Page, name: string) =>
  page.getByRole("tabpanel").getByRole("region", { name, exact: true });
const pill = (page: Page, name: string) => stop(page, name).locator("[data-stop]");
const chip = (page: Page, title: string) =>
  page.getByRole("button", { name: title, exact: true });

test("Moves on the board glide", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill");
  const add = async (title: string, flowId?: string) => {
    const id = (
      await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, { title })
    ).body.id;
    if (flowId) await h.api("POST", `/api/ideas/${id}/moves`, { flowId });
    return id;
  };
  const darkMode = await add("Dark mode", grill?.id);
  await add("Search", grill?.id);
  await add("Export");
  await page.goto(`${h.base}/w/${ws}`);
  await expect(stop(page, "Grill")).toContainText("Search");

  await chapter(
    page,
    "Drop",
    "The chip waits where you let go, then glides into its slot",
  );
  // A slow Host, so the wait before the Move lands can be seen.
  await page.route("**/api/ideas/*/moves", async (route) => {
    await new Promise((done) => setTimeout(done, 1200));
    await route.continue();
  });
  await holdAndDrag(
    chip(page, "Dark mode"),
    pill(page, "Spec"),
    "Hold, then carry it to Spec: it lifts from its own place",
  );
  await expect(
    stop(page, "Spec").getByRole("button", { name: "Dark mode" }),
  ).toBeVisible();
  await page.unroute("**/api/ideas/*/moves");
  await spotlight(
    stop(page, "Grill"),
    "It never showed back at Grill; Search slid up into the room it left",
  );

  await chapter(
    page,
    "Nowhere to go",
    "A chip let go where no Stop takes it slides back",
  );
  await holdAndDrag(
    chip(page, "Search"),
    page.getByRole("button", { name: "Workspace settings" }),
    "No Stop takes it up here",
  );
  await expect(stop(page, "Grill").getByRole("button", { name: "Search" })).toBeVisible();
  await spotlight(stop(page, "Grill"), "Back in its slot at Grill");

  await chapter(page, "Another Device", "A Move from anywhere glides the same way");
  const grillStage = (await h.state()).stages.find((stage) => stage.name === "Grill");
  await h.api("POST", `/api/ideas/${darkMode}/moves`, { to: grillStage?.id });
  await expect(
    stop(page, "Grill").getByRole("button", { name: "Dark mode" }),
  ).toBeVisible();
  await spotlight(
    stop(page, "Grill"),
    "Dark mode slid back up to Grill; Spec moved down",
  );

  await chapter(
    page,
    "A new Idea",
    "It fades into the queue; the lines below slide down",
  );
  await typeInto(page.getByRole("textbox", { name: "New Idea" }), "Offline mode");
  await tap(page.getByRole("button", { name: "Add Idea" }));
  await expect(chip(page, "Offline mode")).toBeVisible();
  await spotlight(
    page.getByRole("region", { name: "Idea queue", exact: true }),
    "Faded in under Export, and nothing below jumped",
  );

  await chapter(page, "Flow tabs", "Another line fades in where the last one was");
  await tap(page.getByRole("tab", { name: /Diagnose/ }));
  await spotlight(page.getByRole("tabpanel"), "The Diagnose line, faded in");
});
