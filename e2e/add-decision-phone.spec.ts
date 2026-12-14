import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { readRepo } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * #91 on the phone, as ticket 255 shapes it (Storyboard 8, steps 1 to 3): an Idea's sheet has one
 * outline Add decision Button under its Children, not an open form; it opens a "New decision"
 * Dialog, whose Add decision makes the child, closes it, and shows the child in the Children.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const WHY = "GitHub didn't answer";

/** "Search", with its Issue, queued in a new Workspace; opens its sheet. */
async function openSearch(page: Page) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Search",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Search" });
  await untilSheetRests(page);
  return { ws, sheet, ideaId: body.id };
}

test("the sheet has one Add decision Button, not an open form; its Dialog adds the child to the Children", async ({
  page,
}) => {
  const { sheet } = await openSearch(page);
  // No form in the sheet: one outline Button, in Progress, in the first screen.
  await expect(sheet.getByRole("textbox", { name: "Decision" })).toHaveCount(0);
  await expect(sheet.getByRole("group", { name: "Add a decision" })).toHaveCount(0);
  const progress = sheet.getByRole("region", { name: "Progress" });
  const open = progress.getByRole("button", { name: "Add decision" });
  await expect(open).toHaveAttribute("data-variant", "outline");
  await expect(open).toBeInViewport();

  await open.click();
  const dialog = page.getByRole("dialog", { name: "New decision" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Under Search");
  // The Dialog's one default Button, off until there is a title.
  const add = dialog.getByRole("button", { name: "Add decision" });
  await expect(add).toHaveAttribute("data-variant", "default");
  await expect(add).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
  await dialog.getByRole("textbox", { name: "Decision" }).fill("How do others rank?");
  // Decide comes first, as grilling is the decision wayfinder files most; each Flow says what it
  // answers (Storyboard 8 keeps a Select, as §2's worked example says).
  const runsOn = dialog.getByRole("combobox", { name: "Runs on" });
  await expect(runsOn).toHaveText("Decide");
  await runsOn.click();
  await expect(page.getByRole("option")).toHaveText([
    "DecideOne decision of a map, grilled on its own",
    "PrototypeA question a quick prototype answers",
    "ResearchA question reading up answers",
  ]);
  await expect(page.getByRole("option").locator("[data-flow-dot]")).toHaveCount(3);
  await page.getByRole("option", { name: /^Research/ }).click();
  await add.click();

  // The Dialog closes onto the sheet, whose Children open on the new child's row.
  await expect(dialog).toBeHidden();
  const children = progress.getByRole("group", { name: "Children" });
  const row = children.getByRole("button", { name: /How do others rank\?/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Research");
  await expect(progress.getByRole("button", { name: "Add decision" })).toBeVisible();
  await eventually(() => {
    const repo = readRepo(h.project);
    expect(repo.issues.find((issue) => issue.number === 41)?.subIssues).toEqual([42]);
    expect(repo.issues.find((issue) => issue.number === 42)?.labels).toContain(
      "wayfinder:research",
    );
  });

  // Back from the sheet closes it onto the board, with no closed Dialog left in history.
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Search", exact: true })).toContainText(
    "0 of 1 children done",
  );
});

test("a failed add keeps the Dialog open with what was typed, and says why at the field", async ({
  page,
}) => {
  const { sheet } = await openSearch(page);
  await page.route(/\/api\/ideas\/[^/]+\/children$/, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, json: { error: WHY } })
      : route.fallback(),
  );
  await sheet.getByRole("button", { name: "Add decision" }).click();
  const dialog = page.getByRole("dialog", { name: "New decision" });
  const field = dialog.getByRole("textbox", { name: "Decision" });
  await field.fill("How do others rank?");
  await dialog.getByRole("button", { name: "Add decision" }).click();
  await expectCalloutAt(page, field, WHY);
  await expect(dialog).toBeVisible();
  await expect(field).toHaveValue("How do others rank?");
});

test("Back closes the Dialog onto the sheet and keeps what was typed on the Device", async ({
  page,
}) => {
  const { sheet } = await openSearch(page);
  await sheet.getByRole("button", { name: "Add decision" }).click();
  const dialog = page.getByRole("dialog", { name: "New decision" });
  await dialog.getByRole("textbox", { name: "Decision" }).fill("How do others rank?");
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(sheet).toBeVisible();

  // The draft outlives a reload too (design language 3.5, 3.9).
  await page.reload();
  await untilSheetRests(page);
  await page
    .getByRole("dialog", { name: "Search" })
    .getByRole("button", { name: "Add decision" })
    .click();
  await expect(dialog.getByRole("textbox", { name: "Decision" })).toHaveValue(
    "How do others rank?",
  );
});
