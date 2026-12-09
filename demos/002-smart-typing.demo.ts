import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #48: an iPhone keyboard's autocorrect and typing aids, in a Session. */
let h: Harness;

test.use({
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
});

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** What iOS does when it autocorrects a word: one replacement in the field. */
const AUTOCORRECT = (word: string, correction: string) => `(() => {
  const field = document.querySelector(".xterm-helper-textarea");
  const at = field.value.lastIndexOf(${JSON.stringify(word)});
  field.setRangeText(${JSON.stringify(correction)}, at, at + ${word.length}, "end");
  field.dispatchEvent(new InputEvent("input", {
    bubbles: true, inputType: "insertReplacementText", data: ${JSON.stringify(correction)},
  }));
})()`;

test("Smart typing", async ({ page }) => {
  await openGrillSession(h, page);
  const screen = page.locator(".xterm-screen");
  await screen.click();
  await page.keyboard.press("Control+u");
  await chapter(
    page,
    "Smart typing",
    "Type to Claude the way you type anywhere on an iPhone",
  );

  await spotlight(
    page.getByRole("button", { name: "Smart typing" }),
    "On by default on an iPhone. Tap to turn it off for this Session",
  );

  await spotlight(screen, "Autocorrect, suggestions and swipe typing now reach Claude");
  await page.keyboard.type("Fix teh", { delay: 90 });
  await page.waitForTimeout(500);
  await page.evaluate(AUTOCORRECT("teh", "the"));
  await page.keyboard.type(" login bug", { delay: 90 });
  await spotlight(screen, "The keyboard fixed a typo, and Claude got the fix");

  await page.keyboard.type(" — it’s “slow”", { delay: 90 });
  await spotlight(screen, "Curly quotes and long dashes arrive as plain text");

  await tap(page.getByRole("button", { name: "Enter" }));
  await expect(page.locator(".xterm-rows")).toContainText(
    'got: Fix the login bug -- it\'s "slow"',
  );
  await spotlight(screen, "Claude got exactly what you meant");
});
