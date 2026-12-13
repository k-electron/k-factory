import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 341: an Idea's sheet never scrolls sideways on a phone (PRINCIPLES.md 9), with its
 * latest Session's row and its controls at the top (ticket 454).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a sheet whose Session is carried on and waiting for you fits a 390 px phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { ws, idea } = await seed();
  const sessionId = await moveTo(idea, "Grill");
  await expect.poll(() => h.screen(sessionId)).toContain("/grill-with-docs");
  await moveTo(idea, "Spec");
  await expect.poll(() => h.screen(sessionId)).toContain("/to-spec");
  await h.send(sessionId, "/ask");

  const { sheet, row, newest } = await openSheet(page, ws, "Spec");
  await expect(row).toContainText("Waiting for you");
  await expect(newest).toContainText(/Session at Spec, carried on/);
  await expectFits(sheet, row, "Answer", 390);
});

test("a sheet whose running Session's row fits doesn't spill into its inset either", async ({
  page,
}) => {
  const { ws, idea } = await seed();
  await moveTo(idea, "Review");
  const { sheet, row } = await openSheet(page, ws, "Review");
  await expect(row).toContainText(/Session at Review/);
  await expectFits(sheet, row, "Open Session", page.viewportSize()?.width ?? 0);
});

async function seed() {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Dark mode" })
  ).body;
  return { ws, idea };
}

/** Moves `idea` to the Stage named `stage` and returns the Session the Move opened or carried on. */
async function moveTo(idea: Idea, stage: string): Promise<string> {
  const to = (await h.state()).stages.find((each) => each.name === stage)?.id;
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.id}/moves`,
    {
      to,
    },
  );
  return moved.body.sessionId;
}

/**
 * Opens the Idea's sheet from its Stage's column: `row` is its latest Session's row, `newest`
 * its History's newest row.
 */
async function openSheet(page: Page, ws: Workspace, stage: string) {
  await page.goto(`${h.base}/w/${ws.id}`);
  await page
    .getByRole("region", { name: stage })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  const newest = sheet
    .getByRole("region", { name: "History" })
    .getByRole("listitem")
    .last();
  return { sheet, row, newest };
}

/** Nothing in the sheet is wider than the phone, and the row's controls are on it. */
async function expectFits(
  sheet: Locator,
  row: Locator,
  action: "Answer" | "Open Session",
  phoneWidth: number,
) {
  expect(
    await sheet.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
  // Nor does the History spill into the sheet's right inset, which scrollWidth doesn't see: its
  // insets match on both sides.
  const insets = await sheet.evaluate((el) => {
    const outer = el.getBoundingClientRect();
    const inner = el.querySelector('[aria-label="History"]')?.getBoundingClientRect();
    return {
      left: (inner?.left ?? 0) - outer.left,
      right: outer.right - (inner?.right ?? 0),
    };
  });
  expect(Math.abs(insets.left - insets.right)).toBeLessThanOrEqual(1);
  const open = await row.getByRole("button", { name: action }).boundingBox();
  expect((open?.x ?? Number.POSITIVE_INFINITY) + (open?.width ?? 0)).toBeLessThanOrEqual(
    phoneWidth,
  );
}
