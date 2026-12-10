import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { FAKE_VIEWPORT, KEYBOARD } from "../e2e/fakeKeyboard.ts";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #49: the terminal and its keys while the phone's on-screen keyboard is up. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(FAKE_VIEWPORT);
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/**
 * Chromium has no on-screen keyboard, so the demo shrinks the visible page as one would and
 * draws a grey stand-in where the keyboard would be.
 */
const OPEN_KEYBOARD = `(() => {
  const pad = document.createElement("div");
  pad.id = "demo-keyboard";
  pad.textContent = "On-screen keyboard";
  pad.style.cssText = "position:fixed;left:0;right:0;bottom:0;height:${KEYBOARD}px;z-index:2147483000;" +
    "background:#2b2b31;color:#9a9aa5;font:600 15px system-ui;display:flex;align-items:center;" +
    "justify-content:center;pointer-events:none;border-top:1px solid #3a3a44";
  document.body.append(pad);
  window.__viewport({ height: window.innerHeight - ${KEYBOARD} });
})()`;

const CLOSE_KEYBOARD = `(() => {
  document.getElementById("demo-keyboard")?.remove();
  window.__viewport({ height: window.innerHeight });
})()`;

test("Typing with the keyboard up", async ({ page }) => {
  await openGrillSession(h, page);
  const screen = page.locator(".xterm-screen");
  const typingKeys = page.getByRole("group", { name: "Typing keys" });
  await chapter(
    page,
    "Typing with the keyboard up",
    "The line you type stays in sight above the phone's keyboard",
  );

  await spotlight(
    page.getByRole("group", { name: "Extra keys" }),
    "Keyboard down: the header and every extra key, as before",
  );

  await tap(screen);
  await page.keyboard.press("Control+u");
  await page.evaluate(OPEN_KEYBOARD);
  await expect(typingKeys).toBeVisible();
  await spotlight(screen, "Keyboard up: the terminal fits the space above it");
  await spotlight(
    typingKeys,
    "The keys you need while typing sit just above the keyboard",
  );

  await page.keyboard.type("Make the header", { delay: 90 });
  await tap(typingKeys.getByRole("button", { name: "New line" }));
  await page.keyboard.type("sticky on scroll", { delay: 90 });
  await spotlight(
    typingKeys.getByRole("button", { name: "New line" }),
    "New line starts a new line in Claude's input without sending",
  );

  await tap(typingKeys.getByRole("button", { name: "New line" }));
  await page.evaluate(`navigator.clipboard.writeText("See the mockup in the issue")`);
  await tap(typingKeys.getByRole("button", { name: "Paste" }));
  await expect(page.locator(".xterm-rows")).toContainText("See the mockup");
  await spotlight(
    typingKeys.getByRole("button", { name: "Paste" }),
    "Paste sends what you copied in one go",
  );

  await tap(typingKeys.getByRole("button", { name: "Enter" }));
  await page.evaluate(CLOSE_KEYBOARD);
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await spotlight(
    page.getByRole("group", { name: "Extra keys" }),
    "Closing the keyboard brings back the header and the extra keys",
  );
});
