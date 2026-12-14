import { resolve } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { answerFinish, openGrillSession, untilBoardRests } from "./session.ts";

/**
 * Ticket 475 (#182, design language 1.1): green means running only. A finished Ticket's mark and
 * a Finished Session's ringed dot are drawn in the Done colour, a running Session's dot in Live;
 * and the current Idea is marked as Selected (on `accent` with a `foreground` border), never in
 * the focus ring's or the primary colour.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const style = (element: Locator, property: string) =>
  element.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property);

test("a finished Ticket is drawn in the Done colour", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Dark mode",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const done = addIssue(h.project, {
    title: "Write colour tokens",
    labels: [],
    state: "closed",
  });
  const open = addIssue(h.project, { title: "Add a theme switch", labels: [] });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [done, open];
  });

  await page.goto(`${h.base}/w/${ws}`);
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).toContainText("1 of 2 done");
  await chip.click();
  const items = page
    .getByRole("dialog")
    .getByRole("list", { name: "Tickets" })
    .getByRole("listitem");
  await expect(items).toHaveCount(2);
  const doneColour = await computedColour(page, "var(--status-done)");
  await expect
    .poll(() => style(items.nth(0).locator("svg").first(), "color"))
    .toBe(doneColour);
  expect(await style(items.nth(1).locator("svg").first(), "color")).not.toBe(doneColour);
});

test("a running Session's dot is Live and a Finished Session's ring is Done", async ({
  page,
}) => {
  await openGrillSession(h, page);
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  const running = page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true });
  const live = await computedColour(page, "var(--status-live)");
  await expect
    .poll(() => style(running.locator('[data-slot="live-dot"]'), "background-color"))
    .toBe(live);

  await running.click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await answerFinish(page, "Finish");
  await expect
    .poll(async () => (await h.state()).ideas[0]?.doneAt)
    .toEqual(expect.any(Number));
  await page.getByRole("button", { name: "Close", exact: true }).click();
  // The next tap lands on a board at rest (issue 553); a tap during the close has its own test.
  await untilBoardRests(page);
  await page.getByRole("button", { name: /Done/ }).click();
  const finished = page
    .getByRole("region", { name: "Done", exact: true })
    .getByRole("button", { name: "Dark mode", exact: true })
    .locator('[data-slot="live-dot"][data-finished]');
  const done = await computedColour(page, "var(--status-done)");
  // A ring is a box-shadow in Tailwind; its colour is the Done colour, not Live.
  await expect.poll(() => style(finished, "box-shadow")).toContain(done);
  expect(await style(finished, "box-shadow")).not.toContain(live);
});

test("the current Idea's chip is marked as Selected, not with the primary colour", async ({
  page,
}) => {
  await openGrillSession(h, page);
  // The panel beside the terminal, where the current Idea is marked, shows from 1024 px.
  await page.setViewportSize({ width: 1024, height: 800 });
  const current = page
    .getByRole("region", { name: "Pipeline" })
    .locator("[aria-current='true']");
  await expect(current).toContainText("Dark mode");
  const [accent, foreground, primary] = await Promise.all(
    ["var(--accent)", "var(--foreground)", "var(--primary)"].map((c) =>
      computedColour(page, c),
    ),
  );
  await expect.poll(() => style(current, "background-color")).toBe(accent);
  expect(await style(current, "border-top-color")).toBe(foreground);
  expect(await style(current, "box-shadow")).not.toContain(primary);
});
