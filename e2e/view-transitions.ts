import { type BrowserContext, expect, type Page } from "@playwright/test";

/** What a View Transition saw: the names in each state, which way it went, how it animated. */
export interface Seen {
  move: string | null;
  /** Which way a view change inside a sheet went (ticket 468), or null for any other. */
  sheetMove: string | null;
  old: string[];
  new: string[];
  skipped?: boolean;
  animations?: { pseudo: string; frames: Keyframe[]; duration: number }[];
}

/** Records each View Transition the page starts from now on. */
export async function recordViewTransitions(context: BrowserContext) {
  await context.addInitScript(`
    window.__transitions = [];
    const named = () =>
      [...document.querySelectorAll("*")]
        .map((el) => getComputedStyle(el).viewTransitionName)
        .filter((name) => name && name !== "none");
    const start = Document.prototype.startViewTransition;
    if (start) {
      Document.prototype.startViewTransition = function (arg) {
        const update = typeof arg === "function" ? arg : arg && arg.update;
        const seen = {
          move: document.documentElement.getAttribute("data-page-move"),
          sheetMove: document.documentElement.getAttribute("data-sheet-move"),
          old: named(),
          new: [],
        };
        window.__transitions.push(seen);
        const transition = start.call(this, async () => {
          if (update) await update();
          seen.new = named();
        });
        transition.ready.then(
          () => {
            seen.animations = document.documentElement
              .getAnimations({ subtree: true })
              .filter((a) => String(a.effect && a.effect.pseudoElement).startsWith("::view-transition"))
              .map((a) => ({
                pseudo: a.effect.pseudoElement,
                frames: a.effect.getKeyframes(),
                duration: Number(a.effect.getComputedTiming().duration) || 0,
              }));
          },
          () => { seen.skipped = true; },
        );
        return transition;
      };
    }
  `);
}

/** Every View Transition recorded since the page loaded. */
export const transitions = (page: Page) => page.evaluate<Seen[]>("window.__transitions");

/** Runs `act`, then expects it to have run exactly one View Transition, and returns it. */
export async function oneTransition(page: Page, act: () => Promise<void>): Promise<Seen> {
  const before = (await transitions(page)).length;
  await act();
  await expect.poll(async () => (await transitions(page)).length).toBe(before + 1);
  await expect
    .poll(async () => (await transitions(page))[before]?.animations)
    .toBeTruthy();
  // Nothing else starts once it has run.
  await page.waitForTimeout(400);
  const all = await transitions(page);
  expect(all).toHaveLength(before + 1);
  const seen = all[before] as Seen;
  expect(seen.skipped).toBeFalsy();
  return seen;
}
