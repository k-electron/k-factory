import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import {
  longestBlockWhileCrossing,
  outsideTheRule,
  recorded,
  recordMotion,
} from "./motion.ts";
import { openGrillSession } from "./session.ts";
import { oneTransition, recordViewTransitions } from "./view-transitions.ts";

/**
 * Ticket 600 (Storyboard 11 step 3; Storyboards 2 and 4, Up): leaving a Session's page for its
 * Idea's sheet, by Close Session or by Up, is one View Transition, Back, and the Idea's title is
 * its shared element, from the Session page's TopBar to the sheet's title (design language §1.6
 * rule 5). The sheet arrives with the board, its header drawn; its sections draw once the page
 * has crossed over, so no frame of the move blocks 100 ms (rule 10, ticket 422).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordViewTransitions(context);
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const sheet = (page: Page) => page.getByRole("dialog");

/** Watches for the sheet's title and its Session row, noting which came while the page crossed. */
async function watchTheSheet(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as {
      __titleWhileCrossing?: boolean;
      __rowWhileCrossing?: boolean;
    };
    const crossing = () => document.documentElement.hasAttribute("data-page-move");
    new MutationObserver((_, watching) => {
      if (
        w.__titleWhileCrossing === undefined &&
        document.querySelector('[role="dialog"] [data-idea-title]')
      )
        w.__titleWhileCrossing = crossing();
      if (document.querySelector('[role="dialog"] section[aria-label="Session"]')) {
        w.__rowWhileCrossing = crossing();
        watching.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

const whileCrossing = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as {
      __titleWhileCrossing?: boolean;
      __rowWhileCrossing?: boolean;
    };
    return { title: w.__titleWhileCrossing, row: w.__rowWhileCrossing };
  });

async function closeSession(page: Page) {
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("menuitem", { name: "Close Session" }).click();
}

test("Close Session carries the Idea's title to its sheet in one Back View Transition", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await watchTheSheet(page);
  let block = 0;
  const seen = await oneTransition(page, async () => {
    block = await longestBlockWhileCrossing(page, () => closeSession(page));
  });

  expect(seen.move).toBe("back");
  expect(seen.old, "the Session page's title leaves").toContain("idea-title");
  expect(seen.new, "and lands as the sheet's title").toContain("idea-title");
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await expect(
    sheet(page).getByRole("region", { name: "Session", exact: true }),
  ).toContainText("Closed");
  expect(await whileCrossing(page)).toEqual({ title: true, row: false });
  expect(block, "no frame of the move blocks 100 ms").toBeLessThan(100);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("Up carries the Idea's title to its sheet the same way", async ({ page }) => {
  await openGrillSession(h, page);
  await watchTheSheet(page);
  const seen = await oneTransition(page, () =>
    page.getByRole("button", { name: "Up", exact: true }).click(),
  );

  expect(seen.move).toBe("back");
  expect(seen.old).toContain("idea-title");
  expect(seen.new).toContain("idea-title");
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await expect(
    sheet(page).getByRole("region", { name: "Session", exact: true }),
  ).toBeVisible();
  expect(await whileCrossing(page)).toEqual({ title: true, row: false });
  expect(outsideTheRule(await recorded(page))).toEqual([]);
});

test("under reduced motion the title fades with its page and crosses nothing", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openGrillSession(h, page);
  const seen = await oneTransition(page, () => closeSession(page));

  expect(seen.move).toBe("back");
  expect(seen.old).not.toContain("idea-title");
  expect(seen.new).not.toContain("idea-title");
  await expect(sheet(page).getByRole("heading", { name: "Dark mode" })).toBeVisible();
});
