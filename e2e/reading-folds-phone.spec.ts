import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 236: a fold the Owner opens or closes in the Reading view keeps its line under the
 * thumb and grows or shrinks downwards, near the end too. Where the end comes up to meet a
 * closing fold, the conversation glides there rather than jumping.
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

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const reply = (page: Page, line: string) =>
  reading(page).getByText(`Made-up reply to: ${line}`, { exact: true });
const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
/** The folded tool calls of the made-up `tools` turn. */
const gitStatus = (page: Page) =>
  reading(page).getByRole("button", { name: /^Bash git status/ });
const longLog = (page: Page) =>
  reading(page).getByRole("button", { name: /^Bash cat made-up\.log/ });

/** Sends `line` and waits for the stand-in to answer it in the terminal. */
async function send(page: Page, sessionId: string, line: string) {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(
    line.startsWith("/transcript") ? "wrote transcript" : `got: ${line}`,
  );
}

/**
 * Opens a Grill Session whose conversation is long and ends in a turn of tool calls, in the
 * Reading view at its end, once the opening's items have risen into place.
 */
async function openAtToolsTurn(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript many");
  await send(page, sessionId, "/transcript tools");
  await view(page, "Reading").click();
  await expect(reading(page).getByText("Checked the made-up project.")).toBeInViewport();
  await settled(page);
  return sessionId;
}

/** Waits for whatever moves in the Reading view to come to rest. */
async function settled(page: Page) {
  await reading(page).evaluate((element) =>
    Promise.allSettled(
      element.getAnimations({ subtree: true }).map((each) => each.finished),
    ),
  );
}

/** Where `locator`'s top is drawn, in px from the page's top. */
async function topOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  return box?.y ?? Number.NaN;
}

/** Scrolls the Reading view to its end, as the Owner's swipe would. */
async function scrollToEnd(page: Page) {
  await reading(page).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  // The scroll is reported a frame later.
  await pause(150);
}

/**
 * Taps `trigger` at the start of a frame, then reads where it is drawn in each frame after,
 * for `ms`: what the Owner sees, glides included.
 */
function framesAfterTap(trigger: Locator, ms = 500): Promise<number[]> {
  return trigger.evaluate(
    (element, ms) =>
      new Promise<number[]>((done) => {
        const tops: number[] = [];
        const started = performance.now();
        requestAnimationFrame(() => {
          (element as HTMLElement).click();
          const sample = () => {
            tops.push(element.getBoundingClientRect().top);
            if (performance.now() - started < ms) requestAnimationFrame(sample);
            else done(tops);
          };
          requestAnimationFrame(sample);
        });
      }),
    ms,
  );
}

test("at the end, opening a fold keeps its line where it was and grows downwards", async ({
  page,
}) => {
  await openAtToolsTurn(page);
  const trigger = longLog(page);
  await expect(trigger).toBeInViewport();
  const before = await topOf(trigger);

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);

  expect(Math.abs((await topOf(trigger)) - before)).toBeLessThanOrEqual(1);
  const content = reading(page).getByText("made-up log line 1", { exact: true });
  await expect(content).toBeInViewport();
  const triggerBox = await trigger.boundingBox();
  expect(await topOf(content)).toBeGreaterThanOrEqual(
    (triggerBox?.y ?? 0) + (triggerBox?.height ?? 0),
  );
});

test("once a fold opened at the end pushes the end out of view, the view holds the line as turns land", async ({
  page,
}) => {
  const sessionId = await openAtToolsTurn(page);
  const trigger = longLog(page);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  const before = await topOf(trigger);

  await h.send(sessionId, "a turn below the open fold");
  await expect(reply(page, "a turn below the open fold")).toBeAttached();
  await pause(400);

  await expect(reply(page, "a turn below the open fold")).not.toBeInViewport();
  expect(Math.abs((await topOf(trigger)) - before)).toBeLessThanOrEqual(1);
  // Go to latest shows by its own rule: the end is far, and something new is below.
  await expect(
    page.getByRole("button", { name: "Go to latest, new turns below" }),
  ).toBeVisible();
});

test("closing a fold at the end keeps its line, the conversation gliding down as the end comes up", async ({
  page,
}) => {
  await openAtToolsTurn(page);
  const trigger = gitStatus(page);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  await scrollToEnd(page);
  await expect(trigger).toBeInViewport();
  const before = await topOf(trigger);
  const motionBefore = (await recorded(page)).length;

  const tops = await framesAfterTap(trigger);

  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  // Nothing jumps: the first frame after the tap draws the line where it was.
  expect(Math.abs(tops[0] - before)).toBeLessThanOrEqual(1);
  // The end came up to meet it, so the conversation glided down by transform at `open`.
  const motion = (await recorded(page)).slice(motionBefore);
  expect(outsideTheRule(motion)).toEqual([]);
  const glides = motion.filter(
    (each) => each.kind === "script" && each.properties.includes("transform"),
  );
  expect(glides.length).toBeGreaterThan(0);
  for (const glide of glides) expect(glide.durationMs).toBe(300);
  // At the end, the view follows again.
  await expect(page.getByRole("button", { name: /^Go to latest/ })).toBeHidden();
});

test("scrolled up mid-conversation, opening and closing a fold keeps its line", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await send(page, sessionId, "/transcript tools");
  for (const line of ["one after", "two after", "three after", "four after"])
    await send(page, sessionId, line);
  await view(page, "Reading").click();
  await expect(reply(page, "four after")).toBeInViewport();
  await settled(page);
  const trigger = gitStatus(page);
  await trigger.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await pause(150);
  const before = await topOf(trigger);

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  expect(Math.abs((await topOf(trigger)) - before)).toBeLessThanOrEqual(1);

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await settled(page);
  expect(Math.abs((await topOf(trigger)) - before)).toBeLessThanOrEqual(1);
});

test("with reduced motion, closing a fold at the end only fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAtToolsTurn(page);
  const trigger = gitStatus(page);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  await scrollToEnd(page);
  const motionBefore = (await recorded(page)).length;

  await framesAfterTap(trigger);

  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  // The context meter's fill, in the bar above, changes in place and may keep its slide.
  const motion = (await recorded(page))
    .slice(motionBefore)
    .filter((each) => each.on !== "meter-indicator");
  expect(motion.filter((each) => each.kind === "script").length).toBeGreaterThan(0);
  for (const each of motion) {
    expect(each.properties).toEqual(["opacity"]);
    expect(each.durationMs).toBeGreaterThan(0);
  }
});

test("a fold's line is a 44 px row on a coarse pointer", async ({ page }) => {
  await openAtToolsTurn(page);
  const box = await gitStatus(page).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
});
