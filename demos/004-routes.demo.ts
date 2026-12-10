import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto } from "./lib.ts";

/** #61-#65: Routes make the Pipeline a graph: a skip, a back move, an early finish, and Settings. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** Puts an Idea called `title` at `stageName` in the Workspace. */
async function ideaAt(wsId: string, title: string, stageName: string) {
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${wsId}/ideas`, {
    title,
  });
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
}

const column = (page: Page, name: string) => page.getByRole("region", { name });
const routesOn = (page: Page, stageName: string) =>
  column(page, stageName).getByRole("list", { name: `${stageName} Routes` });
const routeButton = (page: Page, text: string) =>
  page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button")
    .filter({ hasText: text });

async function openIdea(page: Page, stageName: string, title: string) {
  await tap(column(page, stageName).getByRole("button", { name: title, exact: true }));
}

/** Back from the Session a Move opened, to the board. */
async function backToBoard(page: Page) {
  await expect(page).toHaveURL(/\/s\//);
  await tap(page.getByRole("button", { name: "Back" }));
}

test("Routes: skips, loops and early finishes", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const wsId = ws.body.id;
  await ideaAt(wsId, "Fix the typo in the header", "Grill");
  await ideaAt(wsId, "Dark mode", "Review");
  await ideaAt(wsId, "Offline drafts", "Spec");
  await page.goto(`${h.base}/w/${wsId}`);

  await chapter(
    page,
    "Routes",
    "The Pipeline is a graph now: skip, loop back, finish early",
  );

  await spotlight(routesOn(page, "Grill"), "Each Stage lists its Routes on the board");
  await spotlight(
    routesOn(page, "Review")
      .getByRole("listitem")
      .filter({ hasText: "Changes requested" }),
    "A Route back to an earlier Stage is marked with a back arrow",
  );

  // A skip: a small fix goes from Grill straight to Build.
  await openIdea(page, "Grill", "Fix the typo in the header");
  await spotlight(
    page.getByRole("dialog").getByRole("group", { name: "Routes" }),
    "The Idea offers its Stage's Routes, in order",
  );
  await tap(routeButton(page, "Small: build it now"));
  await backToBoard(page);
  await spotlight(
    column(page, "Build").getByRole("button", {
      name: "Fix the typo in the header",
      exact: true,
    }),
    "Skipped Spec and Tickets, straight to Build",
  );

  // A back move: review sends Dark mode back to Build.
  await openIdea(page, "Review", "Dark mode");
  await tap(routeButton(page, "Changes requested"));
  await backToBoard(page);
  await spotlight(
    column(page, "Build").getByRole("button", { name: "Dark mode", exact: true }),
    "Changes requested: back to Build, with its own Session",
  );

  // An early finish: any Stage can finish an Idea.
  await tap(page.getByRole("button", { name: "Actions for Offline drafts" }));
  await tap(page.getByRole("menuitem", { name: "Move to", exact: true }));
  await spotlight(
    page.getByRole("menuitemradio", { name: "Done" }),
    "Any Stage can finish an Idea early",
  );
  await tap(page.getByRole("menuitemradio", { name: "Done" }));
  await expect(
    column(page, "Spec").getByRole("button", { name: "Offline drafts" }),
  ).toHaveCount(0);

  await chapter(page, "Settings", "Add a Route, name it and pick where it goes");
  await page.goto(`${h.base}/settings`);
  const tickets = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: /Tickets$/ }) });
  await tap(tickets.getByRole("combobox", { name: "New Route goes to" }));
  await tap(page.getByRole("option", { name: "Spec" }));
  await typeInto(
    tickets.getByRole("textbox", { name: "New Route name" }),
    "Spec has gaps",
  );
  await tap(tickets.getByRole("button", { name: "Add Route" }));
  await spotlight(
    page.getByRole("list", { name: "Tickets Routes" }),
    "A new Route from Tickets back to Spec",
  );

  await page.goto(`${h.base}/w/${wsId}`);
  await expect(routesOn(page, "Tickets").getByRole("listitem")).toHaveText([
    "Move to Build",
    "Back: Spec has gaps → Spec",
  ]);
  await spotlight(routesOn(page, "Tickets"), "The board shows it, marked as a back move");
});
