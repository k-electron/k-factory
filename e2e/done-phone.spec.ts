import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { answerFinish } from "./session.ts";

let h: Harness;

/**
 * Waits for the Idea sheet to have gone and what moved on the board as it closed to come to
 * rest. Loops, such as a running Session's ripple, never end, so they aren't waited for.
 */
async function untilBoardRests(page: Page): Promise<void> {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (each) =>
            each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
        )
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
}

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("from Retro the Idea is finished, and shows in the collapsed Done list with its History", async ({
  page,
}) => {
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
  const { stages } = await h.state();
  const retro = stages.find((s) => s.name === "Retro");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: retro?.id });

  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page
    .getByRole("region", { name: "Retro" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await answerFinish(page); // its Session still runs, so Finish asks first (#84)
  await expect(page.getByRole("dialog")).toContainText("Done ·");
  await page.getByRole("button", { name: "Close" }).click();
  // The next tap lands on a board at rest (issue 553); a tap during the close has its own test.
  await untilBoardRests(page);
  expect(await page.getByRole("dialog").count()).toBe(0);

  await expect(page.getByRole("region", { name: "Retro" })).not.toContainText(
    "Dark mode",
  );
  const doneList = page.getByRole("button", { name: /Done/ });
  await expect(doneList).toContainText("1");
  await expect(page.getByRole("button", { name: "Dark mode", exact: true })).toBeHidden();
  await doneList.click();
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "History" }).getByRole("listitem").first(),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "History" })).toContainText(
    /Retro\s*→\s*Done/,
  );
});

test("Done is offered at any Stage, but not in the Idea queue", async ({ page }) => {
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
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Search" });
  const grill = (await h.state()).stages[0];
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id });
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await expect(page.getByRole("option", { name: "Grill" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Done" })).toHaveCount(0);
  // Keys go to the list once its filter has focus. WebKit moves focus there a frame after the
  // list draws, and an Escape pressed before then is lost (issue 538).
  await expect(
    page
      .getByRole("dialog", { name: "Places to move the Idea to" })
      .getByRole("combobox", { name: "Filter" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Close" }).click();
  // The next tap lands on a board at rest (issue 553); a tap during the close has its own test.
  await untilBoardRests(page);
  expect(await page.getByRole("dialog").count()).toBe(0);

  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await answerFinish(page); // its Session still runs, so Finish asks first (#84)
  await expect
    .poll(async () => (await h.state()).ideas.find((i) => i.id === idea.body.id)?.doneAt)
    .toEqual(expect.any(Number));
});
