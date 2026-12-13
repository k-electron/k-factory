import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openEmptyFlows, showFlow } from "./flows.ts";

/**
 * #96: Idea chips are dragged along the Metro lines, by mouse on a wide screen and by a long
 * press on a phone, with no drag handle. A tap still opens the Idea's sheet.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" at `stageName`, or in the Idea queue when none is given. */
async function workspaceWithIdea(stageName?: string) {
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
  if (stageName) {
    const stage = (await h.state()).stages.find((s) => s.name === stageName);
    await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  }
  return ws.body.id;
}

async function darkMode() {
  const idea = (await h.state()).ideas.find((i) => i.title === "Dark mode");
  if (!idea) throw new Error("no Dark mode");
  return idea;
}

/** The id of Dark mode's newest Session, once its Move has opened one. */
async function sessionOfDarkMode() {
  const { id } = await darkMode();
  let sessionId = "";
  await expect
    .poll(async () => {
      const sessions = (await h.state()).sessions.filter((each) => each.ideaId === id);
      sessionId = sessions.at(-1)?.id ?? "";
      return sessionId;
    })
    .not.toBe("");
  return sessionId;
}

async function flowNamed(name: string) {
  const flow = (await h.state()).flows.find((f) => f.name === name);
  if (!flow) throw new Error(`no ${name} Flow`);
  return flow;
}

const chip = (page: Page) => page.getByRole("button", { name: "Dark mode", exact: true });
/** A stop's pill on a line: the drop target the eye aims at. */
const pill = (line: Locator, stop: string) =>
  line.getByRole("region", { name: stop, exact: true }).locator("[data-stop]");

async function centre(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Whether `stop` sits in the band along the board's bottom edge where a chip held over it scrolls
 * the board: dnd-kit's auto-scroll, within a fifth of the board's height of its edge. The board
 * then carries the stop out from under a pointer that waits there (issue 344).
 */
async function inScrollingBand(page: Page, stop: Locator): Promise<boolean> {
  const board = await page
    .locator('[data-slot="scroll-area-viewport"]')
    .filter({ has: stop })
    .boundingBox();
  if (!board) throw new Error("no board");
  return (await centre(stop)).y > board.y + board.height - board.height / 5;
}

/** The words over the chip in the air: what a drop where it is would do. */
const airWords = (page: Page) => page.locator("div:has(> [data-dragged-chip]) > p");

/**
 * Presses the mouse on `from` and carries it to `to`, holding it there until `drop`, which lets
 * go once the chip in the air `says` what the drop does, as the Owner would (issue 344): the drop
 * lands where the board last showed the chip, which may lag the pointer on a busy machine.
 */
async function mouseDrag(page: Page, from: Locator, to: Locator) {
  const a = await centre(from);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 12, a.y + 4, { steps: 4 });
  const b = await centre(to);
  await page.mouse.move(b.x, b.y, { steps: 12 });
  return {
    drop: async (says: string) => {
      await expect(airWords(page)).toHaveText(says);
      await page.mouse.up();
    },
  };
}

/**
 * A finger pressed on `from` for `holdMs`, then moved to `to` and lifted: once the chip in the air
 * `says` what the drop does, when it was held long enough to pick the chip up.
 */
async function touchDrag(
  page: Page,
  from: Locator,
  to: Locator,
  holdMs: number,
  says?: string,
) {
  const cdp = await page.context().newCDPSession(page);
  const a = await centre(from);
  const b = await centre(to);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await touch("touchStart", a.x, a.y);
  await page.waitForTimeout(holdMs);
  for (let step = 1; step <= 12; step++) {
    await touch(
      "touchMove",
      a.x + ((b.x - a.x) * step) / 12,
      a.y + ((b.y - a.y) * step) / 12,
    );
  }
  if (says) await expect(airWords(page)).toHaveText(says);
  await touch("touchEnd", b.x, b.y);
}

test("dragging a queued Idea onto Diagnose starts the Diagnose Flow, and its chip turns red", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "by mouse on a wide screen");
  // Diagnose is the fifth line; a window this tall keeps its stop on screen and clear of the band
  // along the board's bottom edge where a held chip scrolls the board (issue 344), below the
  // empty Flows' fold and the Idea queue's drag line (ticket 176).
  await page.setViewportSize({ width: 1280, height: 1300 });
  const wsId = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  // Diagnose holds nothing yet, so its line is under the empty Flows' fold (ticket 500).
  await openEmptyFlows(page);
  const line = page.getByRole("region", { name: "Diagnose line" });
  expect(await inScrollingBand(page, pill(line, "Diagnose"))).toBe(false);
  const { drop } = await mouseDrag(page, chip(page), pill(line, "Diagnose"));
  await drop("Start Diagnose");
  const diagnose = await flowNamed("Diagnose");
  await expect.poll(async () => (await darkMode()).flowId).toBe(diagnose.id);
  expect((await darkMode()).stageId).toBe(diagnose.stageIds[0]);
  // The drop opens the Stage's Session and lands in it, as a Route does (ticket 180); Back
  // returns to the board.
  await expect(page).toHaveURL(`${h.base}/s/${await sessionOfDarkMode()}`);
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${wsId}`);
  await expect(
    line.getByRole("region", { name: "Diagnose", exact: true }).getByRole("button", {
      name: "Dark mode",
    }),
  ).toHaveAccessibleDescription(/^Diagnose/);
  await expect(chip(page).locator(".bg-flow-red")).toBeVisible();
});

test("dragging from Review to Build records the Changes requested Route", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "by mouse on a wide screen");
  const wsId = await workspaceWithIdea("Review");
  await page.goto(`${h.base}/w/${wsId}`);
  const grill = page.getByRole("region", { name: "Grill line" });
  const { drop } = await mouseDrag(page, chip(page), pill(grill, "Build"));
  await drop("Changes requested → Build");
  await expect
    .poll(async () => (await h.state()).moves.at(-1)?.routeName)
    .toBe("Changes requested");
});

test("while dragging, the stops a drop would reach light up, on the Idea's own line only", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "by mouse on a wide screen");
  const wsId = await workspaceWithIdea("Review");
  await page.goto(`${h.base}/w/${wsId}`);
  await openEmptyFlows(page);
  const grill = page.getByRole("region", { name: "Grill line" });
  const wayfinder = page.getByRole("region", { name: "Wayfinder line" });
  const { drop } = await mouseDrag(page, chip(page), pill(grill, "Build"));
  await expect(pill(grill, "Build")).toHaveAttribute("data-reachable", "");
  await expect(pill(grill, "Spec")).toHaveAttribute("data-reachable", "");
  await expect(pill(grill, "Review")).not.toHaveAttribute("data-reachable");
  await expect(pill(wayfinder, "Build")).not.toHaveAttribute("data-reachable");
  // The others dim, and the chip in the air says what the drop does: `drop` waits for its words.
  await expect(pill(grill, "Review")).toHaveAttribute("data-dimmed", "");
  await expect(pill(grill, "Build")).not.toHaveAttribute("data-dimmed");
  await drop("Changes requested → Build");
  // The Move opens Build's Session and lands in it (ticket 180); back on the board, nothing is lit.
  await expect(page).toHaveURL(`${h.base}/s/${await sessionOfDarkMode()}`);
  await page.goBack();
  await expect(pill(grill, "Review")).not.toHaveAttribute("data-dimmed");
  await expect(pill(grill, "Spec")).not.toHaveAttribute("data-reachable");
});

test("dropping a chip on the Idea queue takes it back off the Pipeline", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "by mouse on a wide screen");
  const wsId = await workspaceWithIdea("Review");
  await page.goto(`${h.base}/w/${wsId}`);
  const queue = page.getByRole("region", { name: "Idea queue", exact: true });
  const { drop } = await mouseDrag(page, chip(page), queue.locator("[data-stop]"));
  await drop("Back to the Idea queue");
  await expect.poll(async () => (await darkMode()).stageId).toBeNull();
  await expect(queue.getByRole("button", { name: "Dark mode" })).toBeVisible();
  // A Move that opens no Session stays on the board (ticket 180).
  await expect(page).toHaveURL(`${h.base}/w/${wsId}`);
});

test("a long press on a phone picks a chip up and drops it on the line's stop", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "by touch on a phone");
  const wsId = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  await showFlow(page, "Diagnose");
  const line = page.getByRole("tabpanel");
  await touchDrag(page, chip(page), pill(line, "Diagnose"), 600, "Start Diagnose");
  const diagnose = await flowNamed("Diagnose");
  await expect.poll(async () => (await darkMode()).flowId).toBe(diagnose.id);
  // The drop lands in the Session it opened (ticket 180), and Back returns to the board on the
  // tab picked, which its address keeps (ticket 401).
  await expect(page).toHaveURL(`${h.base}/s/${await sessionOfDarkMode()}`);
  await page.goBack();
  await expect(page).toHaveURL(`${h.base}/w/${wsId}?flow=${diagnose.id}`);
  await expect(
    line
      .getByRole("region", { name: "Diagnose", exact: true })
      .getByRole("button", { name: "Dark mode" }),
  ).toBeVisible();
});

test("a quick swipe over a chip on a phone moves nothing, and a short tap opens its sheet", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "by touch on a phone");
  const wsId = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  const line = page.getByRole("tabpanel");
  await touchDrag(page, chip(page), pill(line, "Grill"), 0);
  await page.waitForTimeout(300);
  expect((await darkMode()).stageId).toBeNull();
  await chip(page).tap();
  await expect(page.getByRole("dialog")).toContainText("In the Idea queue");
});

test("the board shows no drag handle: a chip is one button, its title", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea("Review");
  await page.goto(`${h.base}/w/${wsId}`);
  await expect(chip(page)).toBeVisible();
  await expect(page.getByRole("button", { name: /drag|handle|grip/i })).toHaveCount(0);
  await expect(chip(page).getByRole("button")).toHaveCount(0);
  await expect(chip(page).locator("svg")).toHaveCount(0);
});

test("a queued Idea's sheet offers each Flow to start from one picker, for those who don't drag", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  await chip(page).click();
  const routes = page.getByRole("dialog").getByRole("group", { name: "Routes" });
  const { flows } = await h.state();
  // One picker of the Flows and one Start (ticket 253).
  await routes.getByRole("combobox", { name: "Flow" }).click();
  await expect(page.getByRole("option")).toHaveCount(flows.length);
  await page.getByRole("option", { name: /^Diagnose/ }).click();
  await expect(routes.getByRole("button")).toHaveText(["Start Diagnose"]);
  await routes.getByRole("button", { name: "Start Diagnose" }).click();
  const diagnose = await flowNamed("Diagnose");
  await expect.poll(async () => (await darkMode()).flowId).toBe(diagnose.id);
  expect((await darkMode()).stageId).toBe(diagnose.stageIds[0]);
});
