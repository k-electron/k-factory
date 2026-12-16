import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { type Motion, outsideTheRule, recorded, recordMotion } from "./motion.ts";
import { openGrillSession } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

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
// The fold with the shortest body: open, it still leaves its line in sight at the end of an
// iPhone's screen, now that code and replies carry a Copy (ticket 681).
const thinking = (page: Page) => reading(page).getByRole("button", { name: "Thinking" });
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

/**
 * Waits for whatever moves in the Reading view to come to rest: its listed animations run out,
 * then nothing in it moves for three frames running. WebKit on a busy runner can list a fold's
 * opening or the view's glide a while after it starts, so the list alone can come up empty
 * while the view still moves (issue 716).
 */
async function settled(page: Page) {
  await reading(page).evaluate(async (element) => {
    await Promise.allSettled(
      element.getAnimations({ subtree: true }).map((each) => each.finished),
    );
    await new Promise<void>((done) => {
      let last = "";
      let still = 0;
      const look = () => {
        const content = element.firstElementChild;
        const now = [
          element.scrollTop,
          element.scrollHeight,
          content ? getComputedStyle(content).transform : "",
          ...[...element.querySelectorAll("[aria-expanded]")].map((each) =>
            Math.round(each.getBoundingClientRect().top * 2),
          ),
        ].join();
        still = now === last ? still + 1 : 0;
        last = now;
        if (still >= 3) done();
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  });
}

/** Where `locator`'s top is drawn, in px from the page's top. */
async function topOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  return box?.y ?? Number.NaN;
}

/** Where a glide started, in px from where it lands: below if positive, above if not. */
const startedAt = (glide: Motion | undefined) =>
  Number(/translateY\((-?[\d.]+)px\)/.exec(glide?.from ?? "")?.[1] ?? Number.NaN);

/** Scrolls the Reading view to its end, as the Owner's swipe would. */
async function scrollToEnd(page: Page) {
  await reading(page).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  // The scroll is reported in the frame after, and a follow it starts glides: once the view is
  // still, both are done.
  await settled(page);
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
  const content = trigger.locator("xpath=following-sibling::*[1]");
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
  await settled(page);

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
  const trigger = thinking(page);
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  await scrollToEnd(page);
  await expect(trigger).toBeInViewport();
  const before = await topOf(trigger);
  const motionBefore = (await recorded(page)).length;

  const tops = await framesAfterTap(trigger);

  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  const after = await topOf(trigger);
  // The end came up to meet it, so the conversation glided down by transform at `open`.
  const motion = (await recorded(page)).slice(motionBefore);
  expect(outsideTheRule(motion)).toEqual([]);
  const glides = motion.filter(
    (each) => each.kind === "script" && each.properties.includes("transform"),
  );
  expect(glides).toHaveLength(1);
  expect(glides[0]?.durationMs).toBe(300);
  // Nothing jumps: the glide starts with the line where it was, and every frame draws it
  // between there and where it lands, moving one way.
  expect(Math.abs(after + startedAt(glides[0]) - before)).toBeLessThanOrEqual(1);
  const drawn = [before, ...tops, after];
  for (let at = 1; at < drawn.length; at++) {
    expect(drawn[at] ?? Number.NaN).toBeGreaterThanOrEqual((drawn[at - 1] ?? 0) - 0.5);
  }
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
  await settled(page);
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
  // What changes in place keeps its motion (rule 8): the context meter's fill, in the bar
  // above, and the fold's chevron turning.
  const motion = (await recorded(page))
    .slice(motionBefore)
    .filter(
      (each) =>
        each.on !== "meter-indicator" &&
        !(each.properties.length === 1 && each.properties[0] === "rotate"),
    );
  expect(motion.filter((each) => each.kind === "script").length).toBeGreaterThan(0);
  for (const each of motion) {
    expect(each.properties).toEqual(["opacity"]);
    expect(each.durationMs).toBeGreaterThan(0);
  }
});

test("a fold's line is a 44 px row on a coarse pointer", async ({ page }) => {
  await openAtToolsTurn(page);
  const box = await gitStatus(page).boundingBox();
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);
});
