import { setTimeout as sleep } from "node:timers/promises";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { turnSawHold } from "./held.ts";
import { longestBlockDuring } from "./motion.ts";

/**
 * Issue 481: what the long-frame checks count (design language 1.6 rule 10). Rule 10 is about
 * the work the page does on its main thread in a frame. A loaded runner also takes the CPU away
 * from the page partway through a frame, which makes that frame long by the clock while the page
 * did little; GitHub's runners did, and Up's checks failed at 136 to 152 ms on frames that took
 * 15 ms of work. So a check counts a frame's main-thread work, not its time on the clock.
 */

/** The page's renderer processes, which a loaded runner can hold off the CPU. */
async function renderers(browser: Browser): Promise<number[]> {
  const cdp = await browser.newBrowserCDPSession();
  const { processInfo } = (await cdp.send("SystemInfo.getProcessInfo")) as {
    processInfo: { type: string; id: number }[];
  };
  await cdp.detach();
  return processInfo.filter((each) => each.type === "renderer").map((each) => each.id);
}

/**
 * Starts a task that spins, in short turns, until the runner has held the page off the CPU once
 * (a gap of over 100 ms between two reads of the clock), then holds the page's renderers off the CPU for
 * 150 ms at a time, five times or until the task has seen a hold, as a loaded runner does: the task's frame is long by the clock,
 * though it does almost nothing. Returns whether the task saw the runner hold it.
 */
async function stallMidFrame(
  page: Page,
  browser: Browser,
  lateMs = 200,
): Promise<{ seen: () => Promise<boolean>; stopped: number[] }> {
  // Found first, so the task's own work before the first hold stays small.
  const pids = await renderers(browser);
  await page.addScriptTag({
    content: `window.__turnSawHold = ${turnSawHold.toString()};`,
  });
  await page.evaluate(() => {
    const w = window as unknown as {
      __held?: boolean;
      __turnSawHold: (clock: () => number, end: number) => boolean;
    };
    w.__held = false;
    // The task spins in 20 ms turns, each its own task, so however late the runner is to the
    // first hold, the work in any one frame stays small (issue 537). A message starts the next
    // turn at once, where a nested timer would wait 4 ms and let a hold land between turns.
    // Until it sees a hold, however late the runner is to it (issue 568), within ten seconds.
    const deadline = performance.now() + 10_000;
    const next = new MessageChannel();
    const clock = () => performance.now();
    const turn = () => {
      if (w.__turnSawHold(clock, Math.min(clock() + 20, deadline))) {
        w.__held = true;
        return;
      }
      if (clock() < deadline) next.port2.postMessage(null);
    };
    next.port1.onmessage = turn;
    setTimeout(turn, 0);
  });
  // A busy runner can be late to the first hold: the CI run that found issue 537 was about
  // 150 ms late, and the task's work until then counted as a long frame.
  await sleep(lateMs);
  const seen = () =>
    page.evaluate(() => (window as unknown as { __held?: boolean }).__held === true);
  // Holds until the task has seen one, up to ten times: a hold that lands between two of its
  // turns goes unseen, and only takes another (issue 568).
  for (let pulse = 0; pulse < 10; pulse++) {
    for (const pid of pids) process.kill(pid, "SIGSTOP");
    await sleep(150);
    for (const pid of pids) process.kill(pid, "SIGCONT");
    await sleep(2);
    if (pulse >= 4 && (await seen())) break;
  }
  return { seen, stopped: pids };
}

/** What a missed hold says: which renderers were stopped, so a list without the page's shows. */
const missed = (stopped: number[]) =>
  `the runner held the page off the CPU mid-frame (renderers stopped: ${JSON.stringify(stopped)}; issue 620)`;

test(
  "a frame the runner holds off the CPU, doing little itself, is no long frame",
  chromiumOnly(THROUGH_CDP),
  async ({ page, browser }) => {
    await page.setContent("<p>A page that does nothing</p>");
    let held = { seen: async () => false, stopped: [] as number[] };

    const block = await longestBlockDuring(page, async () => {
      held = await stallMidFrame(page, browser);
    });

    expect(await held.seen(), missed(held.stopped)).toBe(true);
    expect(block, "a frame long only by the clock blocks nothing").toBeLessThan(50);
  },
);

test(
  "a runner late to its first hold, past the task's first two seconds, still holds it (issue 568)",
  chromiumOnly(THROUGH_CDP),
  async ({ page, browser }) => {
    await page.setContent("<p>A page that does nothing</p>");
    const held = await stallMidFrame(page, browser, 2100);
    expect(await held.seen(), missed(held.stopped)).toBe(true);
  },
);

test(
  "a frame that works past the bound is a long frame",
  chromiumOnly(
    "only Chromium reports long animation frames and traces their work, which this test checks",
  ),
  async ({ page }) => {
    await page.setContent("<p>A page that works</p>");

    const block = await longestBlockDuring(page, () =>
      page.evaluate(
        () =>
          new Promise<void>((done) =>
            setTimeout(() => {
              const end = performance.now() + 600;
              while (performance.now() < end);
              done();
            }, 0),
          ),
      ),
    );

    // The task spins for 600 ms by the clock. A loaded runner leaves it a third of that on the
    // CPU at worst (two busy loops on its one core): 200 ms of work, blocking 150, past the bound.
    expect(block, "a frame that works long blocks past 100 ms").toBeGreaterThan(100);
  },
);
