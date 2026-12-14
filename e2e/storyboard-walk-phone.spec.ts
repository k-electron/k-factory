import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { chromiumOnly } from "./engines.ts";
import { recordMotion } from "./motion.ts";
import { type Storyboard, walk, walkName } from "./storyboard.ts";

/**
 * Ticket 284: the Storyboard walk (ADR 0048) holds a way through to its Storyboard. Here it
 * walks a two-step page made for the test, so each way the app can drift from the Storyboard
 * is shown to fail it: a primary action pushed out of the first screen, a second default
 * action beside it, a tap added on the way, a budget that no longer adds up, a gap the app has
 * closed, and a move that animates a property §1.6 rule 1 doesn't allow. A step can also have the
 * Owner type into a field, which is no tap (ticket 289).
 */
const BASE = "http://walk.test";

test.beforeEach(async ({ context }) => {
  await recordMotion(context);
});

/** Serves `body` at the test's own address, with two places that one action moves between. */
async function serve(page: Page, body: string) {
  await page.route(`${BASE}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width">
        <style>body { margin: 0; font: 16px sans-serif } button { min-height: 44px }</style></head>
        <body>${body}<script>
          const show = (id) => {
            for (const place of document.querySelectorAll("main")) place.hidden = place.id !== id;
          };
        </script></body></html>`,
    }),
  );
}

const button = (name: string, variant: string, onclick = "") =>
  `<button data-slot="button" data-variant="${variant}" onclick="${onclick}">${name}</button>`;

const STEP_ONE = {
  name: "One",
  shows: { role: "heading", name: "One" },
  primary: { role: "button", name: "Go" },
} as const;
const STEP_TWO = {
  name: "Two",
  shows: { role: "heading", name: "Two" },
  primary: { role: "button", name: "Finish" },
} as const;

/** The way through as the test's page draws it: One, then Two, by One's primary action. */
const TWO_STEPS = {
  intent: 99,
  slug: "a-test-way-through",
  lands: "/",
  budget: 1,
  steps: [STEP_ONE, STEP_TWO],
} satisfies Storyboard;

const ONE = (before = "", aside = button("Aside", "outline")) =>
  `<main id="one"><h1>One</h1>${before}${button("Go", "default", "show('two')")}${aside}</main>`;
const TWO = `<main id="two" hidden><h1>Two</h1>${button("Finish", "default")}</main>`;

const options = (pictures?: string) => ({
  base: BASE,
  pictures: pictures ? { dir: pictures, scheme: "light" as const } : undefined,
  timeout: 1_000,
});

test("a walk passes the way through its Storyboard draws, and pictures each step", async ({
  page,
}) => {
  await serve(page, ONE() + TWO);
  const pictures = mkdtempSync(join(tmpdir(), "kf-walk-"));
  const walked = await walk(page, TWO_STEPS, options(pictures));
  expect(walked.taps).toBe(1);
  for (const step of ["1-one-light.png", "2-two-light.png"])
    expect(existsSync(join(pictures, step)), step).toBe(true);
});

test("a walk fails when a step's primary action is moved out of the first screen", async ({
  page,
}) => {
  await serve(page, ONE('<div style="height: 3000px"></div>') + TWO);
  await expect(walk(page, TWO_STEPS, options())).rejects.toThrow(
    /One: its primary action, Go, shows in the first screen/,
  );
});

test("a walk fails when another default action shows beside the primary", async ({
  page,
}) => {
  await serve(page, ONE("", button("Also", "default")) + TWO);
  await expect(walk(page, TWO_STEPS, options())).rejects.toThrow(
    /One: Go is the one default action in the first screen/,
  );
});

test("a walk fails when a tap is added on the way", async ({ page }) => {
  // Go now asks first, so Two is a tap further away.
  await serve(
    page,
    `<main id="one"><h1>One</h1>${button("Go", "default", "show('sure')")}</main>
     <main id="sure" hidden><h1>Sure?</h1>${button("Yes", "default", "show('two')")}</main>${TWO}`,
  );
  await expect(walk(page, TWO_STEPS, options())).rejects.toThrow(/Two: the step shows/);
});

test("a walk fails when its steps take more taps than its budget", async ({ page }) => {
  await serve(page, ONE() + TWO);
  await expect(walk(page, { ...TWO_STEPS, budget: 0 }, options())).rejects.toThrow(
    /taps from where the Owner lands/,
  );
});

test("a walk fails when a gap its Storyboard names has been closed", async ({ page }) => {
  // The Storyboard says Go sits below the first screen until ticket 1 moves it up; it is in it.
  const storyboard = {
    ...TWO_STEPS,
    steps: [
      { ...STEP_ONE, primary: null, next: STEP_ONE.primary, belowFirstScreen: 1 },
      STEP_TWO,
    ],
  } satisfies Storyboard;
  await serve(
    page,
    `<main id="one"><h1>One</h1>${button("Go", "outline", "show('two')")}</main>${TWO}`,
  );
  await expect(walk(page, storyboard, options())).rejects.toThrow(
    /One: Go still sits below the first screen, as gap ticket 1 says/,
  );
});

test(
  "a walk fails when a move animates a property outside §1.6 rule 1",
  chromiumOnly(
    "a walk measures motion in Chromium only (e2e/storyboard.ts), so it can't see the move it should fail on",
  ),
  async ({ page }) => {
    await serve(
      page,
      `<div id="box" style="width: 10px; height: 4px; transition: width 200ms"></div>
     <main id="one"><h1>One</h1>
      ${button("Go", "default", "document.getElementById('box').style.width = '200px'; show('two')")}</main>${TWO}`,
    );
    await expect(walk(page, TWO_STEPS, options())).rejects.toThrow(
      /One: the move animates only what §1.6 rule 1 allows/,
    );
  },
);

test("a default action on its way out, inert and hidden from a screen reader, isn't counted", async ({
  page,
}) => {
  // As Home's empty state leaves while the first Workspace's card arrives.
  await serve(
    page,
    ONE("", `<div inert aria-hidden="true">${button("Leaving", "default")}</div>`) + TWO,
  );
  expect((await walk(page, TWO_STEPS, options())).taps).toBe(1);
});

test("a walk waits for a step's primary action that arrives after its heading", async ({
  page,
}) => {
  // As Home's Needs-you row draws its Answer once the Host has answered, after the page's heading.
  await serve(
    page,
    `<main id="one"><h1>One</h1></main>${TWO}
     <script>setTimeout(() => document.getElementById("one").insertAdjacentHTML("beforeend",
       ${JSON.stringify(button("Go", "default", "show('two')"))}), 300)</script>`,
  );
  expect((await walk(page, TWO_STEPS, options())).taps).toBe(1);
});

test("a walk types what the Owner types at a step, and typing is no tap", async ({
  page,
}) => {
  // As the Compose field: the Owner types, then Send moves on once there is text.
  await serve(
    page,
    `<main id="one"><h1>One</h1><label>Message <input id="message"
       oninput="document.getElementById('go').disabled = !this.value"></label>
       <button id="go" disabled data-slot="button" data-variant="default"
       onclick="document.getElementById('said').textContent = document.getElementById('message').value; show('two')">Go</button></main>
     <main id="two" hidden><h1>Two</h1><p id="said"></p>${button("Finish", "default")}</main>`,
  );
  const storyboard = {
    ...TWO_STEPS,
    steps: [
      {
        ...STEP_ONE,
        types: { into: { role: "textbox", name: "Message" }, text: "hello" },
      },
      STEP_TWO,
    ],
  } satisfies Storyboard;
  expect((await walk(page, storyboard, options())).taps).toBe(1);
  await expect(page.locator("#said")).toHaveText("hello");
});

test("a walk fails when the field a step types into isn't there", async ({ page }) => {
  await serve(page, ONE() + TWO);
  const storyboard = {
    ...TWO_STEPS,
    steps: [
      {
        ...STEP_ONE,
        types: { into: { role: "textbox", name: "Message" }, text: "hello" },
      },
      STEP_TWO,
    ],
  } satisfies Storyboard;
  await expect(walk(page, storyboard, options())).rejects.toThrow(
    /One: the Owner types into Message/,
  );
});

/** One, whose Go is cut at the first screen's right edge on a phone narrower than 600 px. */
const CUT_ONE = `<main id="one" style="white-space: nowrap; overflow: clip"><h1>One</h1>
  <span style="display: inline-block; width: 380px"></span>${button("Go", "outline", "show('two')")}</main>`;
const cutStoryboard = (under?: number) =>
  ({
    ...TWO_STEPS,
    steps: [
      {
        ...STEP_ONE,
        primary: null,
        next: STEP_ONE.primary,
        belowFirstScreen: 1,
        belowFirstScreenUnder: under,
      },
      STEP_TWO,
    ],
  }) satisfies Storyboard;

test("a gap holds while the action that moves on is only partly in the first screen", async ({
  page,
}) => {
  // As the terminal's key row, cut at the right edge on a 390 px phone.
  await serve(page, CUT_ONE + TWO);
  expect((await walk(page, cutStoryboard(), options())).taps).toBe(1);
});

test("a gap seen only on a narrower phone holds there, and fails where the action fits", async ({
  page,
}) => {
  await serve(page, CUT_ONE + TWO);
  expect((await walk(page, cutStoryboard(600), options())).taps).toBe(1);
  // On a phone at least as wide as the gap names, the action must be wholly in the first screen.
  await expect(walk(page, cutStoryboard(300), options())).rejects.toThrow(
    /One: Go, which moves on, shows in the first screen/,
  );
});

/** A dialog's own Button, as an AlertDialog's action draws it: its slot is the dialog's. */
const dialogAction = (name: string, variant: string) =>
  `<button data-slot="alert-dialog-action" data-variant="${variant}">${name}</button>`;

test("a dialog's default action counts as the step's default, as an AlertDialog's Finish does", async ({
  page,
}) => {
  await serve(
    page,
    `${ONE()}<main id="two" hidden><h1>Two</h1>${dialogAction("Finish", "default")}</main>`,
  );
  expect((await walk(page, TWO_STEPS, options())).taps).toBe(1);
});

test("a walk fails when a dialog's default action shows beside the primary", async ({
  page,
}) => {
  await serve(page, ONE("", dialogAction("Aside", "default")) + TWO);
  await expect(walk(page, TWO_STEPS, options())).rejects.toThrow(
    "One: Go is the one default action in the first screen",
  );
});

test("a walk of one fork of its Storyboard is named by the fork, so its pictures keep apart", () => {
  expect(walkName(TWO_STEPS)).toBe("99-a-test-way-through");
  expect(walkName({ ...TWO_STEPS, way: "Carry on" })).toBe(
    "99-a-test-way-through-carry-on",
  );
});
