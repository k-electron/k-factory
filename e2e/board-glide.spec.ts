import { resolve } from "node:path";
import { expect, type Locator, type Page, type Route, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 188: Moves on the board glide. A dropped chip stays where it was dropped and slides into
 * its slot when the Move lands, never showing at its old Stop; every chip and Stop that moves
 * slides from where it was, and a new Idea fades in. Each action shifts nothing (design language
 * §1.6, rules 3, 4 and 7). By touch on a phone, by mouse on a wide screen.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" and "Search" both at Grill, and "Export" in the Idea queue. */
async function board(page: Page, isMobile: boolean) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill");
  const add = async (title: string, flowId?: string) => {
    const id = (
      await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, { title })
    ).body.id;
    if (flowId) await h.api("POST", `/api/ideas/${id}/moves`, { flowId });
    return id;
  };
  const darkMode = await add("Dark mode", grill?.id);
  await add("Search", grill?.id);
  await add("Export");
  await page.goto(`${h.base}/w/${ws}`);
  // On a phone the Grill line is the tab the board opens on; on a wide screen every line shows.
  const line = isMobile
    ? page.getByRole("tabpanel")
    : page.getByRole("region", { name: "Grill line" });
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await expect(line.getByRole("region", { name: "Grill", exact: true })).toContainText(
    "Search",
  );
  // The Moves' sync to GitHub lands on its own time and changes the chips' lines.
  await expect(chip).not.toHaveAccessibleDescription(/Not synced yet/);
  // The line draws in on its first draw (ticket 241): measure the chips once it is in place. A
  // running Session's ripple loops for ever (ticket 242), so only what ends is waited for.
  await expect
    .poll(() =>
      line.evaluate(
        (el) =>
          el
            .getAnimations({ subtree: true })
            .filter((each) => (each as CSSAnimation).animationName?.startsWith("decor-"))
            .filter(
              (each) =>
                each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
            ).length,
      ),
    )
    .toBe(0);
  return { ws, darkMode, line, chip };
}

/**
 * What the board animates: its slides and fades. A control's own transitions (a pill's border,
 * an input's focus ring) are ticket 187's to check.
 */
const glides = async (page: Page) =>
  (await recorded(page)).filter((each) => each.kind !== "transition");

const stop = (line: Locator, name: string) =>
  line.getByRole("region", { name, exact: true });
const pill = (line: Locator, name: string) => stop(line, name).locator("[data-stop]");

/**
 * Answers a Move as the Host does, but as if it opened no Session, so the board stays to show
 * the drop's glide: a drop that opens a Session lands in it (ticket 180).
 */
async function stayOnBoard(route: Route) {
  const response = await route.fetch();
  const body = await response.json();
  await route.fulfill({ response, json: { ...body, sessionId: null } });
}

async function centre(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Picks `from` up, by a held finger on a phone or the mouse, carries it to `to` and lets go. */
async function dragAndDrop(page: Page, isMobile: boolean, from: Locator, to: Locator) {
  const a = await centre(from);
  const b = await centre(to);
  if (!isMobile) {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x + 12, a.y + 4, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await touch("touchStart", a.x, a.y);
  await page.waitForTimeout(500);
  for (let step = 1; step <= 12; step++) {
    await touch(
      "touchMove",
      a.x + ((b.x - a.x) * step) / 12,
      a.y + ((b.y - a.y) * step) / 12,
    );
  }
  await touch("touchEnd", b.x, b.y);
}

/** Every frame from now on: where the Idea's chip is drawn, and whether it can be seen. */
async function watchChip(page: Page, ideaId: string) {
  await page.evaluate((id) => {
    const w = window as unknown as {
      __seen: { x: number; y: number; visible: boolean }[];
      __watching: boolean;
    };
    w.__seen = [];
    w.__watching = true;
    const frame = () => {
      for (const element of document.querySelectorAll(`[data-idea="${id}"]`)) {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        w.__seen.push({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          visible: style.visibility !== "hidden" && Number(style.opacity) > 0.05,
        });
      }
      if (w.__watching) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, ideaId);
  return async () => {
    await page.evaluate(() => {
      (window as unknown as { __watching: boolean }).__watching = false;
    });
    return page.evaluate(
      () =>
        (window as unknown as { __seen: { x: number; y: number; visible: boolean }[] })
          .__seen,
    );
  };
}

test("a dropped chip stays where it was dropped and glides into its slot, shifting nothing", async ({
  page,
  isMobile,
}) => {
  const { darkMode, line, chip } = await board(page, isMobile);
  // Its slot at Grill: the Stop below moves up into the room it leaves, so only the slot counts.
  const was = await centre(chip);
  // A slow answer from the Host, so the time before the Move lands can be seen; and the board
  // stays, as for a Move that opens no Session (one that does lands in it, ticket 180).
  await page.route("**/api/ideas/*/moves", async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await stayOnBoard(route);
  });
  let seen: { x: number; y: number; visible: boolean }[] = [];
  const shift = await shiftDuring(page, async () => {
    await dragAndDrop(page, isMobile, chip, pill(line, "Spec"));
    const stopWatching = await watchChip(page, darkMode);
    await expect(
      stop(line, "Spec").getByRole("button", { name: "Dark mode" }),
    ).toBeVisible();
    await page.waitForTimeout(500);
    seen = await stopWatching();
  });
  expect(shift).toBeLessThan(0.001);
  expect(seen.filter((each) => each.visible).length).toBeGreaterThan(0);
  const atOldStop = seen.filter(
    (each) =>
      each.visible && Math.abs(each.x - was.x) < 8 && Math.abs(each.y - was.y) < 8,
  );
  expect(atOldStop).toEqual([]);
  // Its neighbour slid up into the room it left, by transform.
  const slides = (await recorded(page)).filter((each) => each.kind === "script");
  expect(slides.map((each) => each.on)).toContain("Search");
  // Over the opening motion, as the tokens give it, not a blink.
  expect(slides.find((each) => each.on === "Search")?.durationMs).toBe(300);
  // It lifted from its own place into the tilted pose, over the hover timing.
  const lift = slides.find((each) =>
    ["translate", "rotate", "scale"].every((property) =>
      each.properties.includes(property),
    ),
  );
  expect(lift?.durationMs).toBe(100);
  // The line's old drawing faded out as the new one faded in. On a phone the Stops below Grill
  // move up, so the line is drawn anew; on a wide screen the Stops stand side by side and stay.
  const lines = (await glides(page)).filter(
    (each) => each.kind === "animation" && each.on === "svg",
  );
  if (isMobile) expect(lines.length).toBeGreaterThanOrEqual(2);
  for (const fade of lines) expect(fade.properties).toEqual(["opacity"]);
  expect(outsideTheRule(await glides(page))).toEqual([]);
});

test("a chip dropped where it can't go slides back to its Stop", async ({
  page,
  isMobile,
}) => {
  const { line, chip } = await board(page, isMobile);
  const home = await chip.boundingBox();
  // Let go over the TopBar, where no Stop takes it.
  await dragAndDrop(
    page,
    isMobile,
    chip,
    page.getByRole("button", { name: "Workspace settings" }),
  );
  await expect
    .poll(async () => (await recorded(page)).filter((each) => each.on === "Dark mode"))
    .not.toEqual([]);
  await expect(
    stop(line, "Grill").getByRole("button", { name: "Dark mode" }),
  ).toBeVisible();
  await expect
    .poll(async () => (await chip.boundingBox())?.y)
    .toBeCloseTo(home?.y ?? 0, 0);
  expect(outsideTheRule(await glides(page))).toEqual([]);
});

test("a Route Move and a Move from another Device shift nothing", async ({
  page,
  isMobile,
}) => {
  const { darkMode, line } = await board(page, isMobile);
  const state = await h.state();
  const grill = state.stages.find((stage) => stage.name === "Grill");
  const spec = state.stages.find((stage) => stage.name === "Spec");
  const toSpec = grill?.routes.find((route) => route.toStageId === spec?.id);
  if (!toSpec) throw new Error("Grill has no Route to Spec");

  const routeShift = await shiftDuring(page, async () => {
    await h.api("POST", `/api/ideas/${darkMode}/moves`, { route: toSpec.id });
    await expect(
      stop(line, "Spec").getByRole("button", { name: "Dark mode" }),
    ).toBeVisible();
  });
  expect(routeShift).toBeLessThan(0.001);

  const moveShift = await shiftDuring(page, async () => {
    await h.api("POST", `/api/ideas/${darkMode}/moves`, { to: grill?.id });
    await expect(
      stop(line, "Grill").getByRole("button", { name: "Dark mode" }),
    ).toBeVisible();
  });
  expect(moveShift).toBeLessThan(0.001);
  expect(outsideTheRule(await glides(page))).toEqual([]);
});

test("a new Idea fades into the Idea queue and what is below slides down, shifting nothing", async ({
  page,
  isMobile,
}) => {
  await board(page, isMobile);
  const queue = page.getByRole("region", { name: "Idea queue", exact: true });
  const shift = await shiftDuring(page, async () => {
    await page.getByRole("textbox", { name: "New Idea" }).fill("Offline mode");
    await page.getByRole("button", { name: "Add Idea" }).click();
    await expect(queue.getByRole("button", { name: "Offline mode" })).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  const all = await recorded(page);
  expect(all.find((each) => each.on === "Offline mode")).toMatchObject({
    kind: "script",
    properties: ["opacity"],
  });
  expect(outsideTheRule(all.filter((each) => each.kind !== "transition"))).toEqual([]);
});

test("a Flow tab's line fades in where the last one was", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone shows one line at a time");
  const { ws } = await board(page, isMobile);
  // An Idea on Diagnose gives it a tab to switch to (ticket 499).
  const diagnose = (await h.state()).flows.find((flow) => flow.name === "Diagnose");
  const crash = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Crash on launch",
  });
  await h.api("POST", `/api/ideas/${crash.body.id}/moves`, { flowId: diagnose?.id });
  await expect(page.getByRole("tab", { name: /Diagnose/ })).toBeVisible();
  const shift = await shiftDuring(page, async () => {
    await page.getByRole("tab", { name: /Diagnose/ }).click();
    await expect(page.getByRole("tabpanel")).toContainText("Diagnose");
  });
  expect(shift).toBeLessThan(0.001);
  const fades = (await glides(page)).filter((each) => each.on === "tabs-content");
  expect(fades.length).toBeGreaterThan(0);
  for (const fade of fades) expect(fade.properties).toEqual(["opacity"]);
});

test("with reduced motion, a drop and a new Idea fade in place rather than slide", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { line, chip } = await board(page, isMobile);
  await page.route("**/api/ideas/*/moves", stayOnBoard);
  const shift = await shiftDuring(page, async () => {
    await dragAndDrop(page, isMobile, chip, pill(line, "Spec"));
    await expect(
      stop(line, "Spec").getByRole("button", { name: "Dark mode" }),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "New Idea" }).fill("Offline mode");
    await page.getByRole("button", { name: "Add Idea" }).click();
    await expect(page.getByRole("button", { name: "Offline mode" })).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  const all = await glides(page);
  expect(all.map((each) => each.on)).toEqual(
    expect.arrayContaining(["Dark mode", "Search", "Offline mode"]),
  );
  for (const each of all) {
    expect({ on: each.on, properties: each.properties }).toEqual({
      on: each.on,
      properties: ["opacity"],
    });
    // A fade the eye can follow, at the closing timing or the hover timing, never a blink.
    expect(each.durationMs).toBeGreaterThanOrEqual(100);
  }
});
