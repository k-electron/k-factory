import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 455 (#179, Storyboards 5 and 8): an Idea sheet's Progress lists its Tickets and its
 * Child Ideas, each a fold the Device remembers, and a child's row opens that child's sheet.
 * Ticket 403 (Storyboard 8, step 4): in the same sheet, at the child's own address, so Back
 * returns to the parent's sheet and then the board.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Search", whose Issue has three decisions under it, one closed, one waiting. */
async function parentWithChildren(): Promise<{ ws: string; index: number }> {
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
  const index = addIssue(h.project, {
    title: "Which index?",
    labels: ["wayfinder:grilling"],
  });
  const ranking = addIssue(h.project, {
    title: "How should results rank?",
    labels: ["wayfinder:grilling"],
    blockedBy: [index],
  });
  const others = addIssue(h.project, {
    title: "How do others rank?",
    labels: ["wayfinder:research"],
    state: "closed",
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [index, ranking, others];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  return { ws, index };
}

async function openParent(page: Page, ws: string) {
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Search" })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

test("a parent's sheet lists its Child Ideas, and a child's row opens its sheet", async ({
  page,
}) => {
  const { ws, index } = await parentWithChildren();
  const sheet = await openParent(page, ws);

  const fold = sheet.getByRole("button", { name: /^Children/ });
  await expect(fold).toHaveText(/Children\s*1 of 3 done/);
  await expect(fold).toHaveAttribute("aria-expanded", "true");
  // GitHub's count of every child, and a row for each on the board: the closed one never
  // became an Idea.
  const children = sheet.getByRole("list", { name: "Children" });
  await expect(children.getByRole("listitem")).toHaveCount(2);
  const ranking = children.getByRole("button", { name: /^How should results rank\?/ });
  await expect(ranking).toContainText(`Waits on #${index} Which index?`);
  await expect(children.getByRole("button", { name: /^Which index\?/ })).toContainText(
    "Decide",
  );

  await ranking.click();
  await expect(
    sheet.getByRole("heading", { name: "How should results rank?" }),
  ).toBeVisible();
  await expect(sheet.getByRole("status").filter({ hasText: "Waits on" })).toContainText(
    `Waits on #${index} Which index?`,
  );
  // Close leaves the whole sheet, the parent's too, for the board.
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/w/${ws}$`));
});

test("a folded Children list stays folded on this Device", async ({ page }) => {
  const { ws } = await parentWithChildren();
  let sheet = await openParent(page, ws);
  const fold = sheet.getByRole("button", { name: /^Children/ });
  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(sheet.getByRole("list", { name: "Children" })).toBeHidden();

  await page.reload();
  sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Search" })).toBeVisible();
  await untilSheetRests(page);
  await expect(sheet.getByRole("button", { name: /^Children/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  // Folded, Children is one row, and Progress sits under the Moves, never above them: a queued
  // Idea's Moves are its Start, as its Move to sits under its fields (ticket 254). It is read
  // once the reloaded sheet rests: two reads while it slides up come from different frames of
  // its entrance (issue 545).
  expect(await movingInSheet(page)).toEqual([]);
  const top = async (name: RegExp) =>
    (await sheet.getByRole("button", { name }).boundingBox())?.y ?? 0;
  expect(await top(/^Children/)).toBeGreaterThan(
    (await sheet.getByRole("group", { name: "Routes" }).boundingBox())?.y ?? 0,
  );
  expect(await top(/^Children/)).toBeLessThan(
    (await sheet.getByLabel("Title").boundingBox())?.y ?? 0,
  );
});

/** The sheet's animations still running, loops aside: none once it rests. */
function movingInSheet(page: Page): Promise<string[]> {
  return page.getByRole("dialog").evaluate((sheet) =>
    sheet
      .getAnimations({ subtree: true })
      .filter(
        (each) =>
          each.timeline === document.timeline &&
          each.playState === "running" &&
          each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
      )
      .map((each) => each.constructor.name),
  );
}

/** The id of the Idea titled `title`. */
async function ideaTitled(title: string): Promise<string> {
  const idea = (await h.state()).ideas.find((each) => each.title === title);
  if (!idea) throw new Error(`no Idea titled ${title}`);
  return idea.id;
}

test("a child's sheet opens at its own address, and Back returns to the parent's, then the board", async ({
  page,
}) => {
  const { ws } = await parentWithChildren();
  const parent = await ideaTitled("Search");
  const child = await ideaTitled("How should results rank?");
  const sheet = await openParent(page, ws);

  await sheet
    .getByRole("list", { name: "Children" })
    .getByRole("button", { name: /^How should results rank\?/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/w/${ws}/i/${child}$`));
  await expect(
    sheet.getByRole("heading", { name: "How should results rank?" }),
  ).toBeVisible();
  // The one sheet shows the child in the parent's place: sheets never stack.
  await expect(page.getByRole("dialog")).toHaveCount(1);

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/w/${ws}/i/${parent}$`));
  await expect(sheet.getByRole("heading", { name: "Search", exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/w/${ws}$`));
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("a child's sheet loaded at its address closes onto the board", async ({ page }) => {
  const { ws } = await parentWithChildren();
  const child = await ideaTitled("How should results rank?");
  await page.goto(`${h.base}/w/${ws}/i/${child}`);
  const sheet = page.getByRole("dialog");
  await expect(
    sheet.getByRole("heading", { name: "How should results rank?" }),
  ).toBeVisible();
  await untilSheetRests(page);

  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/w/${ws}$`));
});
