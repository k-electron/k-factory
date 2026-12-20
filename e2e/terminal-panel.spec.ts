/** Wide screens show the Pipeline beside the terminal (#70); narrower ones the terminal alone. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const panel = (page: Page) => page.getByRole("region", { name: "Pipeline" });

test("a wide screen shows the Pipeline beside the terminal, with this Idea marked", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await openGrillSession(h, page);
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator("[data-stop]")).toHaveText([
      /^Idea queue/,
      /^Grill/,
      /^Spec/,
      /^Tickets/,
      /^Build/,
      /^Retro/,
      /^Done/,
    ]);
    // The panel runs top to bottom, one Flow at a time, with its back Routes as dashed arcs (#95).
    await expect(panel(page).locator("[data-line-kind=back]").first()).toBeAttached();
    const grill = panel(page).getByRole("region", { name: "Grill" });
    await expect(grill.locator("[aria-current='true']")).toContainText("Dark mode");
    const terminal = await page.locator(".xterm-screen").boundingBox();
    const side = await panel(page).boundingBox();
    expect(side && terminal && side.x + side.width <= terminal.x).toBe(true);
  }
});

test("a phone or a tablet in portrait shows the terminal alone", async ({
  page,
}, info) => {
  if (info.project.name === "desktop")
    await page.setViewportSize({ width: 834, height: 1112 });
  await openGrillSession(h, page);
  await expect(page.locator(".xterm-screen")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("the panel scrolls to the Idea whose Session is open", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await page.setViewportSize({ width: 1024, height: 600 });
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
  const retro = (await h.state()).stages.find((s) => s.name === "Retro");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: retro?.id },
  );
  await page.goto(`${h.base}/s/${moved.body.sessionId}`);
  await expect(panel(page).locator("[aria-current='true']")).toBeInViewport();
});

test("the panel follows an Idea that a Route takes onto another Flow", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await openGrillSession(h, page);
  await panel(page)
    .getByRole("region", { name: "Grill" })
    .getByRole("button")
    .first()
    .click();
  // The detour is one of Grill's fork options, taken by the one Button (#896).
  await page
    .getByRole("dialog")
    .getByRole("radio", { name: /^Too big: chart a map/ })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Too big: chart a map/ })
    .click();
  await page.keyboard.press("Escape");
  await expect(panel(page).getByRole("tab", { name: /Wayfinder/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(panel(page).getByRole("region", { name: "Chart" })).toContainText(
    "Dark mode",
  );
});

test("the panel opens on the line of the Idea whose Session is open", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await openGrillSession(h, page);
  // Another Idea moves onto Wayfinder after this Session opened.
  const { workspaces, stages } = await h.state();
  const other = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaces[0]?.id}/ideas`,
    { title: "Map" },
  );
  const chart = stages.find((s) => s.name === "Chart");
  await h.api("POST", `/api/ideas/${other.body.id}/moves`, { to: chart?.id });
  await page.reload();
  await expect(panel(page).getByRole("tab", { name: /Grill/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(panel(page).locator("[aria-current='true']")).toContainText("Dark mode");
});

test("a drop in the panel switches the terminal beside it to the Session the Move opens", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await openGrillSession(h, page);
  const before = page.url();
  const chip = panel(page)
    .getByRole("region", { name: "Grill", exact: true })
    .getByRole("button", { name: "Dark mode" });
  const build = panel(page)
    .getByRole("region", { name: "Build", exact: true })
    .locator("[data-stop]");
  const from = await chip.boundingBox();
  const to = await build.boundingBox();
  if (!from || !to) throw new Error("not on screen");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2, {
    steps: 4,
  });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  const buildId = (await h.state()).stages.find((s) => s.name === "Build")?.id;
  await expect.poll(async () => (await h.state()).moves.at(-1)?.toStageId).toBe(buildId);
  await expect(page).not.toHaveURL(before);
  await expect(page).toHaveURL(/\/s\//);
  await expect(panel(page)).toBeVisible();
});

test("a Move into the terminal on a wide screen keeps the Pipeline's width from the start, so nothing shifts", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const start = page.getByRole("dialog").getByRole("button", { name: "Start Grill" });
  await expect(start).toBeVisible();
  await page.waitForTimeout(400);
  // The state is read late, as on a busy Host: the terminal's page opens before the state has
  // its Session (ticket 189).
  await page.route("**/api/state", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  const shift = await shiftDuring(
    page,
    async () => {
      await start.click();
      await expect(page).toHaveURL(/\/s\//);
      await expect(panel(page)).toHaveCSS("width", "320px");
    },
    2500,
  );
  await expect(panel(page).locator("[aria-current='true']")).toContainText("Dark mode");
  expect(shift).toBeLessThan(0.001);
});
