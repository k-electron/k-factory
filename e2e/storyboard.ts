import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import {
  longestBlockDuring,
  outsideTheRule,
  recorded,
  recordMotion,
  shiftDuring,
} from "./motion.ts";

/**
 * The Storyboard walk (ticket 284, ADR 0048): the frames of a Storyboard are the real app. A
 * walk steps through one Intent on a phone as its Storyboard draws it, from where the Owner
 * lands to the outcome, and at each step holds what the Storyboard says: the step shows, its
 * one primary action is in the first screen and is the one default action there, the action
 * that moves on is in the first screen too (or sits below it while a gap ticket says so), and
 * the move to the next step is smooth (§1.6 rules 1, 3 and 5, measured in Chromium). It counts
 * the taps against the Storyboard's budget and saves a picture of each step, outside the repo.
 *
 * A walk file is one call: `walkStoryboard({ intent, slug, lands, budget, steps })`. A step may
 * have the Owner type into a field before its move, which is no tap, and a walk may land on a
 * place the Host makes in its setup, such as a Workspace's board (ticket 289).
 */

/** Something on the page, found as a screen reader finds it: by its role and its name. */
export interface Target {
  role: Parameters<Page["getByRole"]>[0];
  /**
   * Its accessible name, matched whole; or a pattern, where part of the name can't be known
   * ahead, as a conversation's row is named by when it was seen too.
   */
  name: string | RegExp;
  /** Words it holds, for a role named by none, as a status line is. */
  text?: RegExp;
  /** A heading's level. */
  level?: number;
  /** The name of the navigation landmark it sits in, where its name shows twice on the page. */
  within?: string;
}

/** One step of a Storyboard, as built. */
export interface StoryboardStep {
  /** The step's name in the Storyboard; its picture is named by it. */
  name: string;
  /** What shows that the step has arrived: its page's heading, or the section it opens on. */
  shows: Target;
  /**
   * The step's one primary action: the one default action in its first screen. `null` where
   * the step has none, and then no default action may show in its first screen.
   */
  primary: Target | null;
  /** The action that moves on to the next step, one tap; the primary when left out. */
  next?: Target;
  /**
   * The gap ticket while the action that moves on sits below the first screen, as built. The
   * walk holds the gap too: once the action is in the first screen, the Storyboard and this
   * walk move to the step as designed.
   */
  belowFirstScreen?: number;
  /**
   * Where the gap shows only on a phone narrower than this, in CSS px, as the terminal's key
   * row is cut at 390 px and fits on a Pixel 7; on a wider phone the action is in the first
   * screen.
   */
  belowFirstScreenUnder?: number;
  /** What the Owner types at this step, before its move on: typing is no tap. */
  types?: { into: Target; text: string };
}

/** A Storyboard's walk: its Intent, where the Owner lands, its steps and its tap budget. */
export interface Storyboard {
  /** The Intent's number in the index, `docs/storyboards/README.md`. */
  intent: number;
  /** The slug of its Storyboard file, `NN-slug.md`. */
  slug: string;
  /**
   * The fork of the way through this walk takes, where its Storyboard draws more than one (such
   * as Storyboard 11's Carry on): each fork is a walk of its own, named by it.
   */
  way?: string;
  /**
   * The address the Owner lands on, where the budget is counted from; or how to read it from the
   * Host once `setup` has run, for a place it made, such as `/w/:id`.
   */
  lands: string | ((h: Harness) => Promise<string>);
  /** Taps from where the Owner lands to the outcome, as the Storyboard counts them. */
  budget: number;
  steps: StoryboardStep[];
  /** What the Host holds before the Owner lands, made through its API. */
  setup?: (h: Harness) => Promise<void>;
}

export type Scheme = "light" | "dark";

export interface WalkOptions {
  /** The app's address, without a trailing slash. */
  base: string;
  /** Where each step's picture goes, and the Appearance it is taken in. */
  pictures?: { dir: string; scheme: Scheme };
  /** How long a step has to show, in ms. */
  timeout?: number;
}

/** The longest main-thread block a move may cause, headless (§1.6). */
const LONGEST_BLOCK_MS = 100;
/** Layout shift around a move under which nothing moved (§1.6 rule 5). */
const SHIFT = 0.001;

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const twoDigits = (intent: number) => String(intent).padStart(2, "0");

/** A walk's name, `NN-slug` or `NN-slug-way`: its tests' and its pictures folder's. */
export const walkName = ({ intent, slug, way }: Storyboard): string =>
  [twoDigits(intent), slug, ...(way ? [slugOf(way)] : [])].join("-");

function locate(page: Page, target: Target): Locator {
  const scope = target.within
    ? page.getByRole("navigation", { name: target.within, exact: true })
    : page;
  const found = scope.getByRole(target.role, {
    ...(target.name === "" ? {} : { name: target.name, exact: true }),
    ...(target.level === undefined ? {} : { level: target.level }),
  });
  return target.text ? found.filter({ hasText: target.text }) : found;
}

/**
 * The names of the default actions (a shadcn Button in its default variant, an AlertDialog's
 * action among them) that show in the first screen as it stands: on screen, not hidden, not
 * leaving, and not clipped away by a scroller.
 */
function defaultActionsInFirstScreen(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const shows = (el: Element) => {
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        return false;
      // On its way out: what a leaving view keeps on screen while it fades isn't there to use.
      if (el.closest('[inert], [aria-hidden="true"]')) return false;
      let box = el.getBoundingClientRect();
      let { left, top, right, bottom } = box;
      right = Math.min(right, window.innerWidth);
      bottom = Math.min(bottom, window.innerHeight);
      left = Math.max(left, 0);
      top = Math.max(top, 0);
      for (let up = el.parentElement; up; up = up.parentElement) {
        if (getComputedStyle(up).overflow === "visible") continue;
        box = up.getBoundingClientRect();
        left = Math.max(left, box.left);
        top = Math.max(top, box.top);
        right = Math.min(right, box.right);
        bottom = Math.min(bottom, box.bottom);
      }
      return right - left > 1 && bottom - top > 1;
    };
    // An AlertDialog's action is a Button too, drawn under the dialog's own slot.
    const defaults = ["button", "alert-dialog-action"]
      .map((slot) => `[data-slot="${slot}"][data-variant="default"]`)
      .join(", ");
    return [...document.querySelectorAll(defaults)]
      .filter(shows)
      .map((el) => el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName);
  });
}

/** Waits until every animation that ends has ended, so a step is judged and pictured at rest. */
async function settled(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        // A scroll area's foot fade runs on its scroll, not a clock (ticket 858).
        .filter(
          (each) =>
            each.timeline === document.timeline &&
            each.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((each) => each.finished.catch(() => undefined)),
    ),
  );
}

/** The action that moves on from `step`: its own, or its primary's; none at the outcome. */
const moveOnOf = (step: StoryboardStep): Target | null => step.next ?? step.primary;

/**
 * Wholly in the first screen. Not 1: a target placed by a transform, as a menu's row is under
 * Radix's popper, reads 0.9999999 on a phone's 2.625 pixel ratio from float rounding alone
 * (ticket 434), while a cut of a hundredth of a pixel off a 44 px row still reads under this.
 */
const WHOLLY = 1 - 1e-6;

/** Holds one step to its Storyboard, as it arrives. */
async function holdStep(page: Page, step: StoryboardStep, timeout: number) {
  const at = step.name;
  await expect(locate(page, step.shows), `${at}: the step shows`).toBeInViewport({
    timeout,
  });
  if (step.primary) {
    // The primary first: a place can draw it after its heading, once the Host has answered.
    await expect(
      locate(page, step.primary),
      `${at}: its primary action, ${step.primary.name}, shows in the first screen`,
    ).toBeInViewport({ ratio: WHOLLY, timeout });
  }
  await settled(page);
  // Polled: on a slow WebKit run the last step's default can still be leaving.
  const defaults = () => defaultActionsInFirstScreen(page);
  if (step.primary) {
    await expect
      .poll(defaults, {
        message: `${at}: ${step.primary.name} is the one default action in the first screen`,
        timeout,
      })
      .toEqual([step.primary.name]);
  } else {
    await expect
      .poll(defaults, {
        message: `${at}: no default action shows in the first screen`,
        timeout,
      })
      .toEqual([]);
  }
  const next = moveOnOf(step);
  if (!next) return;
  const width = page.viewportSize()?.width ?? 0;
  const gapHere =
    step.belowFirstScreen !== undefined &&
    (step.belowFirstScreenUnder === undefined || width < step.belowFirstScreenUnder);
  if (!gapHere)
    await expect(
      locate(page, next),
      `${at}: ${next.name}, which moves on, shows in the first screen`,
    ).toBeInViewport({ ratio: WHOLLY, timeout });
  // Below the first screen, or cut at its edge: anything short of wholly in it.
  else
    await expect(
      locate(page, next),
      `${at}: ${next.name} still sits below the first screen, as gap ticket ${step.belowFirstScreen} says`,
    ).not.toBeInViewport({ ratio: WHOLLY, timeout });
}

/** Takes the move on from `step`, one tap, held to §1.6 where Chromium can measure it. */
async function move(page: Page, step: StoryboardStep, next: Target) {
  const at = step.name;
  const tap = () => locate(page, next).tap();
  if (page.context().browser()?.browserType().name() !== "chromium") {
    await tap();
    return;
  }
  let block = 0;
  const shift = await shiftDuring(page, async () => {
    block = await longestBlockDuring(page, tap);
  });
  expect(
    outsideTheRule(await recorded(page)),
    `${at}: the move animates only what §1.6 rule 1 allows`,
  ).toEqual([]);
  expect(shift, `${at}: the move shifts no layout`).toBeLessThan(SHIFT);
  expect(block, `${at}: no frame of the move blocks ${LONGEST_BLOCK_MS} ms`).toBeLessThan(
    LONGEST_BLOCK_MS,
  );
}

/** Types what the Owner types at `step` into its field, which is no tap. */
async function type(page: Page, step: StoryboardStep, timeout: number) {
  if (!step.types) return;
  const field = locate(page, step.types.into);
  await expect(
    field,
    `${step.name}: the Owner types into ${step.types.into.name}`,
  ).toBeVisible({ timeout });
  await field.fill(step.types.text);
}

/**
 * Walks `storyboard` from where the Owner lands: holds each step, pictures it, and takes the
 * move on, one tap. Fails at the first step that drifts from the Storyboard.
 */
export async function walk(
  page: Page,
  storyboard: Storyboard & { lands: string },
  options: WalkOptions,
): Promise<{ taps: number }> {
  const timeout = options.timeout ?? 10_000;
  await page.goto(`${options.base}${storyboard.lands}`);
  let taps = 0;
  for (const [at, step] of storyboard.steps.entries()) {
    await holdStep(page, step, timeout);
    await type(page, step, timeout);
    if (options.pictures) {
      mkdirSync(options.pictures.dir, { recursive: true });
      await page.screenshot({
        path: join(
          options.pictures.dir,
          `${at + 1}-${slugOf(step.name)}-${options.pictures.scheme}.png`,
        ),
      });
    }
    const next = moveOnOf(step);
    if (at === storyboard.steps.length - 1 || !next) break;
    await move(page, step, next);
    taps += 1;
  }
  expect(taps, "taps from where the Owner lands to the outcome").toBe(storyboard.budget);
  return { taps };
}

/**
 * Defines the walk of `storyboard`: once in light and once in dark, against a Host of its own,
 * each step pictured under the test output folder as
 * `storyboards/<project>/<walk name>/<step>-<scheme>.png`.
 */
export function walkStoryboard(storyboard: Storyboard): void {
  const named = walkName(storyboard);
  const way = storyboard.way ? `, ${storyboard.way}` : "";
  test.describe(`Storyboard ${storyboard.intent}${way}`, () => {
    let h: Harness;

    test.beforeEach(async ({ context }) => {
      h = await startHarness({ webDir: resolve("dist/web") });
      await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
      await recordMotion(context);
      await storyboard.setup?.(h);
    });

    test.afterEach(async () => {
      await h.close();
    });

    for (const scheme of ["light", "dark"] as const)
      test(`walks ${named} in ${scheme}`, async ({ page }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        const lands =
          typeof storyboard.lands === "string"
            ? storyboard.lands
            : await storyboard.lands(h);
        await walk(
          page,
          { ...storyboard, lands },
          {
            base: h.base,
            pictures: {
              dir: join(
                testInfo.project.outputDir,
                "storyboards",
                testInfo.project.name,
                named,
              ),
              scheme,
            },
          },
        );
      });
  });
}
