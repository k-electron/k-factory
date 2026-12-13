import { mkdirSync, renameSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import type { Flow } from "../src/shared/api.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly } from "./engines.ts";
import {
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
  shiftSinceLoad,
} from "./motion.ts";

/**
 * Ticket 247 (spec 238, ADR 0046): each Workspace card on Home shows a small picture of its
 * Pipeline, one short line per Flow in its Flow colour with a dot for each Idea at its Stop, the
 * Idea queue at the start and Done at the end. A picture only: the card's words say it all, so a
 * screen reader loses nothing. Phone first, Chromium only (design language 2 and 3.12).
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

interface Board {
  ws: string;
  flows: Flow[];
  /** A Stage's id by its name. */
  stage: (name: string) => string;
  /** Adds an Idea, on a Flow's first Stage when one is named. */
  add: (title: string, flow?: string) => Promise<string>;
}

/** A Workspace on the harness's project folder, and ways to fill it. */
async function workspace(folder = h.project): Promise<Board> {
  const ws = (await h.api<{ id: string }>("POST", "/api/workspaces", { folder })).body.id;
  const { flows, stages } = await h.state();
  const stage = (name: string) => {
    const found = stages.find((each) => each.name === name);
    if (!found) throw new Error(`no Stage ${name}`);
    return found.id;
  };
  const add = async (title: string, flow?: string) => {
    const id = (
      await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, { title })
    ).body.id;
    if (flow) {
      const flowId = flows.find((each) => each.name === flow)?.id;
      if (!flowId) throw new Error(`no Flow ${flow}`);
      await h.api("POST", `/api/ideas/${id}/moves`, { flowId });
    }
    return id;
  };
  return { ws, flows, stage, add };
}

/** The picture on a Workspace card, if it has one. */
const pictureOf = (card: Locator) => card.locator('[data-slot="pipeline-picture"]');

interface Drawn {
  /** The lines that show, by their Flow's name, top to bottom. */
  lines: string[];
  /** How many dots show at each Stop, keyed "Flow/Stop", or "Idea queue". */
  dots: Record<string, number>;
}

/** What a card's picture draws once it has settled: the lines that show and the dots at each Stop. */
const drawn = (card: Locator): Promise<Drawn> =>
  pictureOf(card).evaluate((picture) => {
    const shows = (el: Element) => Number(getComputedStyle(el).opacity) > 0.5;
    const lines = [...picture.querySelectorAll("[data-line]")]
      .filter(shows)
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map((line) => line.getAttribute("data-line") ?? "");
    const dots: Record<string, number> = {};
    for (const dot of picture.querySelectorAll("[data-dot]")) {
      if (!shows(dot)) continue;
      const line = dot.getAttribute("data-dot-line");
      const stop = dot.getAttribute("data-dot-stop") ?? "";
      const key = line ? `${line}/${stop}` : stop;
      dots[key] = (dots[key] ?? 0) + 1;
    }
    return { lines, dots };
  });

/** The contrast of each line that shows against its card, as the browser draws both. */
const lineContrast = (card: Locator) =>
  card.evaluate((cardEl) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no 2d canvas");
    const rgb = (colour: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a };
    };
    const linear = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) =>
      0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const card = cardEl.querySelector('[data-slot="card"]') ?? cardEl;
    const back = rgb(getComputedStyle(card).backgroundColor);
    if (back.a !== 255) throw new Error("the card isn't opaque");
    return [...cardEl.querySelectorAll("[data-line]")]
      .filter((line) => Number(getComputedStyle(line).opacity) > 0.5)
      .map((line) => {
        const ink = rgb(getComputedStyle(line).backgroundColor);
        const [hi, lo] = [luminance(ink), luminance(back)].sort((a, b) => b - a);
        return {
          line: line.getAttribute("data-line"),
          opaque: ink.a === 255,
          ratio: ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05),
        };
      });
  });

/** Where each piece of a card's text sits, to tell that none of it moved. */
const textBoxes = (card: Locator) =>
  card.locator('[data-slot="card-header"] *').evaluateAll((els) =>
    els.map((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return [left, top, width, height].map(Math.round);
    }),
  );

const cards = (page: Page) => page.getByRole("main").getByRole("listitem");

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, a card pictures its Pipeline: a line per Flow in its colour, a dot per Idea`, async ({
    page,
  }) => {
    const board = await workspace();
    await board.add("Dark mode", "Grill");
    await board.add("Search", "Grill");
    await board.add("Login fails", "Diagnose");
    await board.add("Export");
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(h.base);
    const card = cards(page).first();
    await expect(card).toContainText("1 in the Idea queue · 3 on the Pipeline");
    const picture = pictureOf(card);
    await expect(picture).toHaveAttribute("aria-hidden", "true");
    await page.waitForTimeout(800);

    expect(await drawn(card)).toEqual({
      lines: ["Grill", "Diagnose"],
      dots: { "Grill/Grill": 2, "Diagnose/Diagnose": 1, "Idea queue": 1 },
    });
    // The picture sits under the counts, never above them (design language 3.8).
    const counts = await card.getByText("on the Pipeline").boundingBox();
    const box = await picture.boundingBox();
    expect(box && counts && box.y >= counts.y + counts.height).toBe(true);

    const contrast = await lineContrast(card);
    expect(contrast.map((each) => each.line)).toEqual(["Grill", "Diagnose"]);
    for (const each of contrast) {
      expect(each.opaque, `${each.line} is drawn in its full colour`).toBe(true);
      expect(each.ratio, `${each.line} against the card`).toBeGreaterThanOrEqual(3);
    }
    expect(await shiftSinceLoad(page)).toBeLessThan(0.001);
    expect(outsideTheRule(await recorded(page))).toEqual([]);
  });
}

test("a Move glides its dot to the new Stop without a reload, a new request or a shift", async ({
  page,
}) => {
  const board = await workspace();
  const darkMode = await board.add("Dark mode", "Grill");
  await board.add("Search", "Grill");
  const exportIdea = await board.add("Export");
  await page.goto(h.base);
  const card = cards(page).first();
  await expect(card).toContainText("1 in the Idea queue · 2 on the Pipeline");
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    (window as unknown as { __sameDocument: boolean }).__sameDocument = true;
  });
  const before = await textBoxes(card);
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path !== "/api/events") requests.push(path);
  });

  const moved = await shiftDuring(page, async () => {
    await h.api("POST", `/api/ideas/${darkMode}/moves`, { to: board.stage("Spec") });
    await expect
      .poll(() => drawn(card))
      .toEqual({
        lines: ["Grill"],
        dots: { "Grill/Grill": 1, "Grill/Spec": 1, "Idea queue": 1 },
      });
  });
  expect(moved).toBeLessThan(0.001);

  // An Idea leaving the Idea queue for a Flow with no line yet: the line comes in, and still
  // nothing on the page moves.
  const triage = board.flows.find((flow) => flow.name === "Triage")?.id;
  const added = await shiftDuring(page, async () => {
    await h.api("POST", `/api/ideas/${exportIdea}/moves`, { flowId: triage });
    await expect
      .poll(() => drawn(card))
      .toEqual({
        lines: ["Grill", "Triage"],
        dots: { "Grill/Grill": 1, "Grill/Spec": 1, "Triage/Triage": 1 },
      });
  });
  expect(added).toBeLessThan(0.001);

  expect(await page.evaluate("window.__sameDocument")).toBe(true);
  // Only the app's own read of the state, which every change brings: the picture asks for nothing.
  expect(new Set(requests)).toEqual(new Set(["/api/state"]));
  expect(await textBoxes(card)).toEqual(before);
  const motions = await recorded(page);
  expect(outsideTheRule(motions)).toEqual([]);
  // The dot glides: it moves by translate, not by jumping.
  expect(
    motions
      .filter((each) => each.on === "pipeline-dot")
      .flatMap((each) => each.properties),
  ).toContain("translate");
});

test(
  "under reduced motion a moved dot fades in at its new Stop instead of gliding",
  chromiumOnly("the recorder can miss a short fade in WebKit, issue 520"),
  async ({ page }) => {
    const board = await workspace();
    const darkMode = await board.add("Dark mode", "Grill");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(h.base);
    const card = cards(page).first();
    await expect(card).toContainText("0 in the Idea queue · 1 on the Pipeline");
    await page.waitForTimeout(500);
    await h.api("POST", `/api/ideas/${darkMode}/moves`, { to: board.stage("Spec") });
    await expect
      .poll(() => drawn(card))
      .toEqual({ lines: ["Grill"], dots: { "Grill/Spec": 1 } });
    await page.waitForTimeout(300);
    const dots = (await recorded(page)).filter((each) => each.on === "pipeline-dot");
    expect(dots.length).toBeGreaterThan(0);
    for (const dot of dots) {
      expect(dot.properties).toEqual(["opacity"]);
      expect(dot.durationMs).toBeGreaterThan(0);
    }
  },
);

test(
  "a Missing Workspace shows no picture, only its Badge and words",
  chromiumOnly("in WebKit a Missing Workspace's Badge was not found once, issue 542"),
  async ({ page }) => {
    const gone = join(h.root, "projects", "beta");
    mkdirSync(gone, { recursive: true });
    const board = await workspace(gone);
    await board.add("Dark mode", "Grill");
    // Its Grill Session is up before the folder goes, and then ends, so Home leads with it,
    // needing the Owner, above the card (issue 542).
    await expect.poll(() => h.launches().length).toBe(1);
    // Taken away in one step, as the Owner moving the folder would (issue 346): adding the Idea
    // left GitHub work running in the folder, and the fake gh keeps its repo file there, so a
    // remove could find a new entry mid-walk. What is still running follows the folder away.
    renameSync(gone, join(h.root, "moved-away"));
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await expect
      .poll(async () => (await h.state()).sessions.map((each) => each.state))
      .toEqual(["exited"]);
    await page.goto(h.base);
    const card = cards(page).first();
    await expect(card.getByText("Missing", { exact: true })).toBeVisible();
    await expect(card).toContainText("0 in the Idea queue · 1 on the Pipeline");
    await expect(pictureOf(card)).toHaveCount(0);
  },
);

test("a screen reader hears the card as before: its name, folder and counts", async ({
  page,
}) => {
  const board = await workspace();
  await board.add("Dark mode", "Grill");
  await board.add("Export");
  await page.goto(h.base);
  const card = cards(page).first();
  await expect(pictureOf(card)).toHaveAttribute("aria-hidden", "true");
  await expect(card.getByRole("button")).toHaveAccessibleName("alpha");
  await expect(card).toMatchAriaSnapshot(`
    - listitem:
      - button "alpha"
      - text: ${h.project} 1 in the Idea queue · 1 on the Pipeline
  `);
  // Nothing in the picture can be tapped: a tap on it opens the Workspace like the rest.
  await pictureOf(card).tap({ force: true });
  await expect(page).toHaveURL(`${h.base}/w/${board.ws}`);
});
