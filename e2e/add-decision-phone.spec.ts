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
    "PrototypeA question only running code can answer",
    "ResearchA question that reading sources answers",
  ]);
  await expect(page.getByRole("option").locator("[data-flow-dot]")).toHaveCount(3);
  await page.getByRole("option", { name: /^Research/ }).click();
  await add.click();

  // The Dialog closes onto the sheet, whose Children open on the new child's row.
  await expect(dialog).toBeHidden();
  const children = progress.getByRole("list", { name: "Children" });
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

test("the new child's row shows wholly though nothing else scrolls the sheet to it", async ({
  page,
}) => {
  // As on WebKit, where the focus going back to Add decision doesn't scroll the sheet: the sheet
  // itself brings the child it opened onto into view (Storyboard 8, step 3).
  await page.addInitScript(() => {
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (options) {
      focus.call(this, { ...options, preventScroll: true });
    };
  });
  // A short phone, so the sheet scrolls and its first screen ends near Add decision.
  await page.setViewportSize({ width: 412, height: 420 });
  const { sheet } = await openSearch(page);
  const open = sheet.getByRole("button", { name: "Add decision" });
  // Add decision at the foot of the first screen, where the new rows land under it.
  await open.evaluate((button) => button.scrollIntoView({ block: "end" }));
  await open.click();
  const dialog = page.getByRole("dialog", { name: "New decision" });
  await dialog.getByRole("textbox", { name: "Decision" }).fill("How do others rank?");
  await dialog.getByRole("button", { name: "Add decision" }).click();
  await expect(dialog).toBeHidden();
  const row = sheet
    .getByRole("list", { name: "Children" })
    .getByRole("button", { name: /How do others rank\?/ });
  // Where it lands: the glides that make room for it drew it higher on the way. A glide the
  // next render cuts short is replaced by another, so wait until none is running.
  await row.evaluate(async (element) => {
    for (;;) {
      const glides: Animation[] = [];
      for (let at: Element | null = element; at; at = at.parentElement)
        glides.push(
          ...at
            .getAnimations()
            // A foot fade runs on the scroll, not the clock, and never finishes (#858).
            .filter(
              (glide) =>
                glide.playState === "running" && glide.timeline === document.timeline,
            ),
        );
      if (glides.length === 0) return;
      await Promise.allSettled(glides.map((glide) => glide.finished));
    }
  });
  await expect(row).toBeInViewport({ ratio: 1 });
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

test("a tap outside the Dialog closes the Dialog onto the sheet, not the sheet too", async ({
  page,
}) => {
  const { sheet } = await openSearch(page);
  await sheet.getByRole("button", { name: "Add decision" }).click();
  const dialog = page.getByRole("dialog", { name: "New decision" });
  await dialog.getByRole("textbox", { name: "Decision" }).fill("How do others rank?");
  // Above the Dialog, on the dimmed page: the press is the Dialog's to close, and only it
  // closes, as Back does (ticket 435). On WebKit a stray press closed both (issue 734).
  const box = await dialog.boundingBox();
  await page.mouse.click(8, Math.max(4, (box?.y ?? 40) / 2));
  await expect(dialog).toBeHidden();
  await expect(sheet).toBeVisible();
});

test("a tap outside the open Runs on list closes the list, not the Dialog or the sheet", async ({
  page,
}) => {
  const { sheet } = await openSearch(page);
  await sheet.getByRole("button", { name: "Add decision" }).click();
  const dialog = page.getByRole("dialog", { name: "New decision" });
  await dialog.getByRole("textbox", { name: "Decision" }).fill("How do others rank?");
  await dialog.getByRole("combobox", { name: "Runs on" }).click();
  await expect(page.getByRole("option")).toHaveCount(3);
  // Tapped once the list has finished opening, as a finger would: it listens for a press outside
  // it a moment after it opens, and a busy runner could tap before then (issue 773).
  await page.locator('[data-slot="select-content"]').evaluate(async (list) => {
    await Promise.all(list.getAnimations().map((animation) => animation.finished));
    await new Promise((frame) =>
      requestAnimationFrame(() => requestAnimationFrame(frame)),
    );
  });
  // While the list is open the page takes no presses of its own, so this one lands on the page's
  // root: it is the list's to close, and the Dialog and the sheet stay (issue 734).
  await page.mouse.click(8, 8);
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  // The Dialog hides the sheet from the accessibility tree while it is open, so this finds the
  // sheet by its slot.
  await expect(page.locator('[data-slot="drawer-popup"]')).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(sheet).toBeVisible();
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
