import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { computedColour } from "./colour.ts";
import { shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 237: the Reading view reads like a conversation in a messaging app, in Primer's
 * colours, light and dark. The Owner's messages sit on the right in a bubble tinted with a soft
 * gradient of the accent; Claude's items sit on the left at full width; turns are grouped by
 * space; and each new item rises a little as it fades in (ADR 0045).
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.addInitScript(RECORD_ARRIVALS);
});

test.afterEach(async () => {
  await h.close();
});

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
/** The item of a turn that holds `text`: the Owner's message or Claude's reply. */
const item = (page: Page, text: string) =>
  reading(page).locator("[data-turn] > *", { hasText: text });
const reply = (line: string) => `Made-up reply to: ${line}`;
/** The Owner's message itself, inside its item beside its Copy (ticket 681). */
const bubbleOf = (page: Page, text: string) =>
  item(page, text).first().locator(".owner-message");

/** Sends `line` and waits for the stand-in to answer it in the terminal. */
async function send(page: Page, sessionId: string, line: string) {
  await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(`got: ${line}`);
}

/** Opens a Grill Session that has had `lines` sent, in the Reading view, settled. */
async function readAfter(page: Page, ...lines: string[]): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  for (const line of lines) await send(page, sessionId, line);
  await view(page, "Reading").click();
  await expect(item(page, reply(lines.at(-1) ?? ""))).toBeInViewport();
  await pause(400);
  return sessionId;
}

/**
 * Notes each item as it lands in a turn of the Reading view, the moment it is added: how far
 * below its place it is drawn, how opaque it is, and what its animations move, for how long.
 */
const RECORD_ARRIVALS = `
  window.__arrivals = [];
  const note = (element) => {
    const style = getComputedStyle(element);
    const matrix = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
    // Its own words, not its Copy Button's (ticket 681).
    const words = element.cloneNode(true);
    for (const button of words.querySelectorAll("button")) button.remove();
    window.__arrivals.push({
      text: (words.textContent ?? "").trim(),
      below: matrix.m42,
      opacity: Number(style.opacity),
      animations: element.getAnimations().map((animation) => ({
        properties: [...new Set(animation.effect.getKeyframes().flatMap((frame) => Object.keys(frame)))]
          .filter((key) => !["offset", "easing", "composite", "computedOffset"].includes(key))
          .filter((key) => !(key === "filter" && animation.effect.getKeyframes()
            .every((frame) => !frame.filter || /^(none|blur\\(0(px)?\\))$/.test(String(frame.filter))))),
        durationMs: Number(animation.effect.getComputedTiming().duration) || 0,
      })),
    });
  };
  new MutationObserver((changes) => {
    for (const change of changes)
      for (const added of change.addedNodes) {
        if (!(added instanceof Element)) continue;
        if (added.hasAttribute("data-turn")) for (const child of added.children) note(child);
        else if (added.parentElement?.hasAttribute("data-turn")) note(added);
      }
  }).observe(document, { childList: true, subtree: true });
`;

interface Arrival {
  text: string;
  below: number;
  opacity: number;
  animations: { properties: string[]; durationMs: number }[];
}

const arrivals = (page: Page) => page.evaluate<Arrival[]>("window.__arrivals");

/** The colours a CSS gradient runs through, as `rgb(…)`. */
function stops(gradient: string): string[] {
  return [...gradient.matchAll(/rgba?\([^)]*\)|color\(srgb [^)]*\)/g)].map(([stop]) =>
    asRgb(stop),
  );
}

/** A computed colour as `rgb(…)`: Chromium writes a mixed one as `color(srgb r g b)`. */
function asRgb(colour: string): string {
  const srgb = /^color\(srgb ([^)]*)\)$/.exec(colour)?.[1];
  if (srgb === undefined) return colour;
  const [r, g, b] = srgb.split(" ").map((c) => Math.round(Number(c) * 255));
  return `rgb(${r}, ${g}, ${b})`;
}

function channels(colour: string): [number, number, number] {
  const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).map(Number);
  return [r, g, b];
}

/** WCAG's contrast ratio between two `rgb(…)` colours. */
function contrast(one: string, other: string): number {
  const luminance = (colour: string) => {
    const [r, g, b] = channels(colour).map((c) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** What `locator` shows: its text colour and its background, colour and image. */
const look = async (locator: Locator) => {
  const shown = await locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      color: style.color,
      backgroundColor: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      borderRadius: style.borderTopLeftRadius,
    };
  });
  return { ...shown, color: asRgb(shown.color) };
};

test("the Owner's message is a tinted bubble on the right, and Claude's reply spans the column", async ({
  page,
}) => {
  await readAfter(page, "a short question");
  const bubble = bubbleOf(page, "a short question");
  const answer = item(page, reply("a short question"));
  const turn = reading(page).locator("[data-turn]").last();

  const [bubbleBox, answerBox, turnBox] = await Promise.all(
    [bubble, answer, turn].map((each) => each.boundingBox()),
  );
  if (!bubbleBox || !answerBox || !turnBox) throw new Error("not laid out");
  // On the right, no wider than 85% of the column.
  expect(bubbleBox.x + bubbleBox.width).toBeCloseTo(turnBox.x + turnBox.width, 0);
  expect(bubbleBox.width).toBeLessThanOrEqual(turnBox.width * 0.85 + 0.5);
  // Claude's reply has no bubble: it takes the column's whole width.
  expect(answerBox.width).toBeCloseTo(turnBox.width, 0);

  const shown = await look(bubble);
  expect(shown.backgroundImage).toMatch(/^linear-gradient\(/);
  expect(shown.backgroundColor).not.toBe(await computedColour(page, "var(--muted)"));
  expect(shown.borderRadius).toBe("10px");
  expect(shown.color).toBe(await computedColour(page, "var(--foreground)"));
  // Two tints of the accent, neither the page's own background.
  const tints = stops(shown.backgroundImage);
  expect(tints).toHaveLength(2);
  const background = await computedColour(page, "var(--background)");
  for (const tint of tints) expect(tint).not.toBe(background);
  expect((await look(answer)).backgroundImage).toBe("none");
});

test("turns are grouped by space: 20 px apart with no rule, items 8 px apart", async ({
  page,
}) => {
  await readAfter(page, "the first question", "the second question");
  const turns = reading(page).locator("[data-turn]");
  const first = turns.nth(-2);
  const second = turns.last();

  const [firstBox, secondBox] = await Promise.all([
    first.boundingBox(),
    second.boundingBox(),
  ]);
  if (!firstBox || !secondBox) throw new Error("not laid out");
  expect(secondBox.y - (firstBox.y + firstBox.height)).toBeCloseTo(20, 0);
  for (const turn of [first, second]) {
    const borders = await turn.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.borderTopWidth, style.borderBottomWidth];
    });
    expect(borders).toEqual(["0px", "0px"]);
  }

  const asked = await item(page, "the second question").first().boundingBox();
  const answered = await item(page, reply("the second question")).boundingBox();
  if (!asked || !answered) throw new Error("not laid out");
  expect(answered.y - (asked.y + asked.height)).toBeCloseTo(8, 0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`in ${scheme}, the bubble's words and links read at 4.5:1 on both its tints`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await readAfter(page, "see https://links.example.test/look for the look");
    const bubble = bubbleOf(page, "for the look");
    const link = bubble.getByRole("link");

    const tints = stops((await look(bubble)).backgroundImage);
    expect(tints).toHaveLength(2);
    const words = (await look(bubble)).color;
    const linked = (await look(link)).color;
    for (const tint of tints) {
      expect(contrast(words, tint)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(linked, tint)).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test("a new turn's items rise 8 px as they fade in, by transform and opacity, shifting nothing", async ({
  page,
}) => {
  const sessionId = await readAfter(page, "an earlier question");
  const before = (await arrivals(page)).length;

  const shift = await shiftDuring(page, async () => {
    await h.send(sessionId, "a question that rises");
    await expect(item(page, reply("a question that rises"))).toBeInViewport();
  });

  expect(shift).toBeLessThan(0.001);
  const landed = (await arrivals(page)).slice(before);
  const owners = landed.filter((each) => each.text === "a question that rises");
  const claudes = landed.filter((each) => each.text === reply("a question that rises"));
  expect(owners).toHaveLength(1);
  expect(claudes).toHaveLength(1);
  for (const each of [...owners, ...claudes]) {
    // It starts 8 px lower, unseen, and comes up into place.
    expect(each.below).toBeCloseTo(8, 0);
    expect(each.opacity).toBeLessThan(0.05);
    expect(each.animations.length).toBeGreaterThan(0);
    for (const animation of each.animations) {
      expect(animation.properties.sort()).toEqual(["opacity", "transform"]);
      expect(animation.durationMs).toBe(300);
    }
  }
});

test("with reduced motion, a new turn's items only fade in", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sessionId = await readAfter(page, "an earlier question");
  const before = (await arrivals(page)).length;

  await h.send(sessionId, "a question that fades");
  await expect(item(page, reply("a question that fades"))).toBeInViewport();

  const landed = (await arrivals(page))
    .slice(before)
    .filter((each) =>
      ["a question that fades", reply("a question that fades")].includes(each.text),
    );
  expect(landed).toHaveLength(2);
  for (const each of landed) {
    expect(each.below).toBe(0);
    expect(each.animations.length).toBeGreaterThan(0);
    for (const animation of each.animations) {
      expect(animation.properties).toEqual(["opacity"]);
      expect(animation.durationMs).toBeGreaterThan(0);
    }
  }
});

test("a link in the Owner's message stays a link to its own address, inside the bubble", async ({
  page,
}) => {
  await readAfter(page, "see https://links.example.test/look for the look");
  const bubble = item(page, "for the look").first();
  const link = bubble.getByRole("link", { name: "https://links.example.test/look" });

  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://links.example.test/look");
  await expect(link).toHaveAttribute("target", "_blank");
  // It stands apart from the words around it, as a link.
  expect((await look(link)).color).not.toBe((await look(bubble)).color);
});
