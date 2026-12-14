/**
 * The phone specs run in Chromium on a Pixel 7 and in WebKit on an iPhone (ticket 391). A test
 * that WebKit can't run, for what the test does rather than what the app does there, passes
 * `chromiumOnly(why)` as its details: the iPhone project leaves tests tagged `@chromium-only`
 * out, and the reason shows in the report. A WebKit failure that is the app's gets fixed; only
 * one that needs work of its own is tagged, with its issue named in the why until that issue
 * fixes it.
 */
export function chromiumOnly(why: string) {
  if (why.trim() === "") throw new Error("a Chromium-only test says why");
  return {
    tag: "@chromium-only",
    annotation: { type: "chromium-only", description: why },
  };
}

/** Why: the test drives a finger or a slow CPU through Chrome's DevTools protocol. */
export const THROUGH_CDP =
  "it drives the browser through Chrome's DevTools protocol, which WebKit doesn't speak";

/** Why: the test scrolls with a mouse wheel, which mobile WebKit doesn't have. */
export const WHEEL = "it scrolls with a mouse wheel, which mobile WebKit doesn't have";
