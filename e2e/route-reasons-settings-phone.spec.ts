/**
 * Ticket 897 (spec #894, ADR 0072): the Owner puts a Route's reason in his own words in a Stage's
 * editor, saved on its own as its name is, and moves which Route his Stage suggests from the
 * Route's More; the Idea's sheet follows. A Flow's line is labelled as when to pick it. On a
 * 390 x 844 phone.
 */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openIdeaSheet, seedIdea, untilSheetRests } from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.setViewportSize({ width: 390, height: 844 });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens Settings, then the editor of the Stage named `name`, and gives the editor. */
async function editStage(page: Page, name: string): Promise<Locator> {
  await page.goto(`${h.base}/settings?tab=pipeline`);
  await page
    .getByRole("list", { name: "Stages" })
    .getByRole("link", { name: new RegExp(`^${name} `) })
    .click();
  const editor = page.getByRole("dialog", { name });
  await expect(editor).toBeVisible();
  await untilSheetRests(page);
  return editor;
}

/** The row of Spec's Route named `label` (its name, or where it goes when unnamed). */
const specRoute = (editor: Locator, label: string) =>
  editor
    .getByRole("list", { name: "Spec Routes" })
    .getByRole("listitem")
    .filter({
      has: editor.page().getByRole("button", { name: `More for Route ${label}` }),
    });

/** Takes `action` from the More of Spec's Route named `label`. */
async function fromMore(editor: Locator, label: string, action: string) {
  await specRoute(editor, label)
    .getByRole("button", { name: `More for Route ${label}` })
    .click();
  await editor.page().getByRole("menuitem", { name: action }).click();
}

/** The Routes of the open Idea's sheet. */
const routesOn = (sheet: Locator) => sheet.getByRole("group", { name: "Routes" });

test("a Route's reason saves on its own and shows on the sheet; Suggest this Route moves Suggested to it", async ({
  page,
}) => {
  const { workspaceId } = await seedIdea(h, { at: "Spec" });
  const editor = await editStage(page, "Spec");
  const grilling = specRoute(editor, "Needs more grilling");
  const reason = grilling.getByRole("textbox", { name: "Route reason" });
  await expect(reason).toHaveValue("If the spec left questions open");
  await expect(reason).toHaveAttribute("placeholder", "When to take it, in one line");
  await reason.fill("The spec still has open questions");
  await reason.blur();
  await expect
    .poll(async () => {
      const spec = (await h.state()).stages.find((stage) => stage.name === "Spec");
      return spec?.routes.find((route) => route.name === "Needs more grilling")?.reason;
    })
    .toBe("The spec still has open questions");

  // Suggesting it takes the mark from Move to Tickets; the menu says which way it goes.
  await fromMore(editor, "Needs more grilling", "Suggest this Route");
  await expect(grilling.getByText("Suggested", { exact: false })).toBeVisible();
  await specRoute(editor, "Move to Tickets")
    .getByRole("button", { name: "More for Route Move to Tickets" })
    .click();
  await expect(page.getByRole("menuitem", { name: "Suggest this Route" })).toBeVisible();
  await page.keyboard.press("Escape");

  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  const buttons = routesOn(sheet).getByRole("button");
  await expect(buttons).toHaveText(["Needs more grilling → Grill", "Move to Tickets"]);
  await expect(buttons.first()).toHaveAccessibleDescription(
    /^Suggested: The spec still has open questions/,
  );
  await expect(buttons.nth(1)).toHaveAccessibleDescription(
    /^Cut it into tracer-bullet tickets/,
  );
  await expect(routesOn(sheet).getByText(/^Suggested/)).toHaveCount(1);
});

test("Stop suggesting on Spec's Route to Tickets turns Spec into a fork on the sheet", async ({
  page,
}) => {
  const { workspaceId } = await seedIdea(h, { at: "Spec" });
  const editor = await editStage(page, "Spec");
  await fromMore(editor, "Move to Tickets", "Stop suggesting");
  await expect(
    specRoute(editor, "Move to Tickets").getByText("Suggested", { exact: false }),
  ).toHaveCount(0);
  await expect
    .poll(async () => {
      const spec = (await h.state()).stages.find((stage) => stage.name === "Spec");
      return spec?.routes.some((route) => route.suggested);
    })
    .toBe(false);

  // A Stage with two Routes and none suggested is a fork: nothing on the sheet is suggested,
  // and both ways are still offered.
  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  await expect(routesOn(sheet)).toContainText("Tickets");
  await expect(routesOn(sheet)).toContainText("Needs more grilling");
  await expect(routesOn(sheet).getByText(/Suggested/)).toHaveCount(0);
});

test("a Flow's line in Settings is labelled when to pick it", async ({ page }) => {
  await page.goto(`${h.base}/settings?tab=pipeline`);
  const flows = page.getByRole("region", { name: "Flows" });
  await expect(
    flows.getByRole("textbox", { name: /^Grill\s*·\s*When to pick it$/ }),
  ).toHaveValue("Most Ideas start here: grill it into shape");
});
