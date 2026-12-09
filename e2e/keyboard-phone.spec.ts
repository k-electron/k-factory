import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * A stand-in for the visual viewport, which shrinks when a phone's on-screen keyboard opens.
 * Chromium has no on-screen keyboard, so the tests shrink it themselves with `__viewport`.
 */
const FAKE_VIEWPORT = `(() => {
  const viewport = new EventTarget();
  // Until a test sets a size, the visible page is the whole page. Read late: at this point
  // the page's mobile viewport is not applied yet.
  const whole = { width: () => window.innerWidth, height: () => window.innerHeight, offsetTop: () => 0 };
  let size = {};
  for (const key of ["width", "height", "offsetTop"]) {
    Object.defineProperty(viewport, key, { get: () => size[key] ?? whole[key]() });
  }
  Object.defineProperty(window, "visualViewport", { get: () => viewport });
  window.__viewport = (next) => {
    size = { ...size, ...next };
    viewport.dispatchEvent(new Event("resize"));
  };
})()`;

/** How far a phone's on-screen keyboard shrinks the visible page. */
const KEYBOARD = 300;

let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.addInitScript(FAKE_VIEWPORT);
});

test.afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session, focuses its terminal, clears the Prompt, and opens the "keyboard". */
async function keyboardUp(page: Page): Promise<{ height: number; top: number }> {
  await openGrillSession(h, page);
  await page.locator(".xterm-screen").click();
  await page.keyboard.press("Control+u");
  const size = await page.evaluate<{ height: number }>(
    `({ height: window.innerHeight })`,
  );
  const visible = { height: size.height - KEYBOARD, top: 40 };
  await page.evaluate(
    `window.__viewport({ height: ${visible.height}, offsetTop: ${visible.top} })`,
  );
  return visible;
}

const typingKeys = (page: Page) => page.getByRole("group", { name: "Typing keys" });

test("with the keyboard up the page fits what is visible, with the typing keys above the keyboard", async ({
  page,
}) => {
  const visible = await keyboardUp(page);
  await expect(typingKeys(page)).toBeVisible();
  await expect(page.getByRole("group", { name: "Extra keys" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);

  const keys = await typingKeys(page).boundingBox();
  const screen = await page.locator(".xterm-screen").boundingBox();
  if (!keys || !screen) throw new Error("not on screen");
  // The keys sit at the bottom of the visible area, just above the keyboard.
  expect(
    Math.abs(keys.y + keys.height - (visible.top + visible.height)),
  ).toBeLessThanOrEqual(1);
  // The terminal fills the visible area above them, so the cursor line stays in sight.
  expect(screen.y).toBeGreaterThanOrEqual(visible.top);
  expect(screen.y + screen.height).toBeLessThanOrEqual(keys.y + 1);
});

test("closing the keyboard brings back the header and the extra keys", async ({
  page,
}) => {
  await keyboardUp(page);
  await expect(typingKeys(page)).toBeVisible();
  await page.evaluate(`window.__viewport({ height: window.innerHeight, offsetTop: 0 })`);
  await expect(typingKeys(page)).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Extra keys" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
});

test("rotating the phone with the keyboard up keeps the keyboard-up layout", async ({
  page,
}) => {
  await keyboardUp(page);
  await expect(typingKeys(page)).toBeVisible();
  await page.evaluate(`window.__viewport({ width: 860, height: 120, offsetTop: 0 })`);
  await page.waitForTimeout(200);
  await expect(typingKeys(page)).toBeVisible();
});

test("a typing key keeps the terminal focused, so the keyboard stays up", async ({
  page,
}) => {
  await keyboardUp(page);
  await typingKeys(page).getByRole("button", { name: "Escape" }).click();
  expect(
    await page.evaluate<boolean>(
      `document.activeElement?.classList.contains("xterm-helper-textarea") ?? false`,
    ),
  ).toBe(true);
  await expect(typingKeys(page)).toBeVisible();
});

test("New line starts a new line in Claude Code's input without sending", async ({
  page,
}) => {
  await keyboardUp(page);
  await page.keyboard.type("one");
  await typingKeys(page).getByRole("button", { name: "New line" }).click();
  await page.keyboard.type("two");
  await typingKeys(page).getByRole("button", { name: "Enter" }).click();
  await eventually(async () =>
    expect(h.launches()[0]?.input.trimEnd().endsWith("one\ntwo")).toBe(true),
  );
});

test("Paste sends the clipboard as one bracketed paste", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await keyboardUp(page);
  await page.evaluate(`navigator.clipboard.writeText("pasted\\nlines")`);
  await typingKeys(page).getByRole("button", { name: "Paste" }).click();
  await eventually(async () =>
    // The Move pasted the Prompt first; Paste is the next one.
    expect(h.launches()[0]?.pastes.at(-1)).toBe("pasted\rlines"),
  );
});
