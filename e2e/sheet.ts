import { expect, type Locator, type Page } from "@playwright/test";
import type { Workspace } from "../src/shared/api.ts";
import type { Harness } from "../test/harness.ts";

/**
 * Waits until the open sheet's entrance has run: it has slid up and its sections have risen in,
 * so a tap lands where a control rests (#425). A busy runner can draw a frame late, and
 * Playwright then reads a control as still while the sheet is about to slide on under it. Loops,
 * such as a running Session's ripple, never end, so they aren't waited for. A sheet that arrives
 * with its page, as by Up from a Session, shows its header alone while the page crosses over and
 * draws its sections once it has (ticket 600), so their rise is waited for too. A scroll area's
 * foot fade runs on its scroll, not a clock, and ends only at the area's end (ticket 858).
 */
export async function untilSheetRests(page: Page): Promise<void> {
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").locator("[data-framed]")).toHaveCount(0);
  await page.getByRole("dialog").evaluate((sheet) =>
    Promise.all(
      sheet
        .getAnimations({ subtree: true })
        .filter(
          (each) =>
            each.timeline === document.timeline &&
            each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
        )
        // A rise that a re-render takes off ends early, as cancelled: the sheet rests all the same.
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
}

/** Waits until a picked list, a Select's or a Combobox's, has finished closing and is gone. */
export async function untilListCloses(page: Page): Promise<void> {
  await expect(
    page.locator('[data-slot="select-content"], [data-slot="combobox-content"]'),
  ).toHaveCount(0);
}

/**
 * Waits until the open list, a Select's or a Combobox's, has finished opening and a frame has
 * drawn, so a tap lands on the option it was aimed at, as a finger's would (issues 590, 773).
 */
export async function untilListOpens(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const lists = document.querySelectorAll(
      '[data-slot="select-content"], [data-slot="combobox-content"]',
    );
    await Promise.all(
      [...lists].flatMap((list) =>
        list
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
    await new Promise((frame) =>
      requestAnimationFrame(() => requestAnimationFrame(frame)),
    );
  });
}

/** Adds a Workspace over `folder`, the harness's project folder unless named, and returns it. */
export async function seedWorkspace(h: Harness, folder = h.project): Promise<Workspace> {
  return (await h.api<Workspace>("POST", "/api/workspaces", { folder })).body;
}

/**
 * Adds an Idea titled `title` to the Workspace `workspaceId`, or to a new Workspace over the
 * project folder when none is named. With `at`, the Idea then moves to the Stage of that name,
 * which opens its Session where the Stage has one; without, it waits in the Idea queue.
 */
export async function seedIdea(
  h: Harness,
  {
    title = "Dark mode",
    at,
    workspaceId,
  }: { title?: string; at?: string; workspaceId?: string } = {},
): Promise<{ workspaceId: string; ideaId: string }> {
  const ws = workspaceId ?? (await seedWorkspace(h)).id;
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title,
  });
  if (at) {
    const stage = (await h.state()).stages.find((each) => each.name === at);
    await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  }
  return { workspaceId: ws, ideaId: idea.body.id };
}

/**
 * Opens the board of Workspace `workspaceId`, taps the Idea titled `title` and returns its sheet
 * once the sheet shows the Idea's heading and has come to rest. A spec that measures the sheet's
 * entrance, or what moves in it as it opens, opens it itself instead, since this waits that out.
 */
export async function openIdeaSheet(
  page: Page,
  h: Harness,
  workspaceId: string,
  title: string,
): Promise<Locator> {
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: title, exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: title })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}
