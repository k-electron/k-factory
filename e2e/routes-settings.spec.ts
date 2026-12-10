/** Settings edits each Stage's Routes (#64), and an Idea offers what Settings shows. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" at `stageName`. */
async function workspaceWithIdeaAt(stageName: string) {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  return ws.body.id;
}

/** The Routes of a Stage's card in Settings, one list item each. */
function routesOf(page: Page, stageName: string) {
  return page.getByRole("list", { name: `${stageName} Routes` }).getByRole("listitem");
}

/** The Route buttons an Idea at `stageName` offers in its sheet. */
async function offersAt(page: Page, wsId: string, stageName: string) {
  await page.goto(`${h.base}/w/${wsId}`);
  await page
    .getByRole("region", { name: stageName })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  return page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button");
}

test("removing a Route in Settings takes it off the Idea, and adding it back brings it back", async ({
  page,
}) => {
  const wsId = await workspaceWithIdeaAt("Spec");
  await page.goto(`${h.base}/settings`);
  await expect(routesOf(page, "Spec")).toHaveCount(2);
  await routesOf(page, "Spec")
    .nth(1)
    .getByRole("button", { name: "Remove Route Needs more grilling" })
    .click();
  await expect(routesOf(page, "Spec")).toHaveCount(1);
  await expect(await offersAt(page, wsId, "Spec")).toHaveText(["Move to Tickets"]);

  await page.goto(`${h.base}/settings`);
  const spec = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({
      has: page.getByRole("heading", { name: /Spec$/ }),
    });
  await spec.getByRole("combobox", { name: "New Route goes to" }).click();
  await page.getByRole("option", { name: "Grill" }).click();
  await spec.getByRole("textbox", { name: "New Route name" }).fill("Needs more grilling");
  await spec.getByRole("button", { name: "Add Route" }).click();
  await expect(routesOf(page, "Spec")).toHaveCount(2);
  await expect(await offersAt(page, wsId, "Spec")).toHaveText([
    "Move to Tickets",
    "Needs more grilling → Grill",
  ]);
});

test("Settings renames a Route, changes where it goes, and reorders it", async ({
  page,
}) => {
  const wsId = await workspaceWithIdeaAt("Review");
  await page.goto(`${h.base}/settings`);
  const changes = routesOf(page, "Review").nth(1);
  const name = changes.getByRole("textbox", { name: "Route name" });
  await name.fill("Needs work");
  await name.blur();
  await changes.getByRole("combobox", { name: "Goes to" }).click();
  await page.getByRole("option", { name: "Spec" }).click();
  await changes.getByRole("button", { name: "Move Route Needs work up" }).click();
  await expect(routesOf(page, "Review").nth(0).getByRole("textbox")).toHaveValue(
    "Needs work",
  );
  await expect(await offersAt(page, wsId, "Review")).toHaveText([
    "Needs work → Spec",
    "Merged → Retro",
    // The other "Changes requested" is now the only one, so it's offered (#100).
    "Changes requested → Implement",
  ]);
});

test("a Route to Done with no name offers Finish", async ({ page }) => {
  const wsId = await workspaceWithIdeaAt("Grill");
  await page.goto(`${h.base}/settings`);
  const grill = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: /Grill$/ }) });
  await grill.getByRole("combobox", { name: "New Route goes to" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await grill.getByRole("button", { name: "Add Route" }).click();
  await expect(routesOf(page, "Grill")).toHaveCount(5);
  await expect(await offersAt(page, wsId, "Grill")).toHaveText([
    "Move to Spec",
    "Needs a prototype → Prototype",
    "Too big: chart a map → Chart",
    "Small: build it now → Implement",
    "Finish",
  ]);
});

test("changing a Route keeps an unsaved edit to its Stage", async ({ page }) => {
  await page.goto(`${h.base}/settings`);
  const spec = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: /Spec$/ }) });
  const prompt = spec.getByRole("textbox", { name: "Prompt", exact: true });
  await prompt.fill("Half-typed prompt");
  await routesOf(page, "Spec")
    .nth(1)
    .getByRole("button", { name: "Remove Route Needs more grilling" })
    .click();
  await expect(routesOf(page, "Spec")).toHaveCount(1);
  await expect(prompt).toHaveValue("Half-typed prompt");
  await expect(spec.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
});
