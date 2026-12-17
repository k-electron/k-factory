import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly } from "./engines.ts";
import { FAKE_VIEWPORT, KEYBOARD } from "./fakeKeyboard.ts";
import { openGrillSession } from "./session.ts";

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
/** xterm.js's hidden textarea: while it has focus, the on-screen keyboard stays up. */
const terminalInput = (page: Page) => page.locator(".xterm-helper-textarea");

test("with the keyboard up the page fits what is visible, with the typing keys above the keyboard", async ({
  page,
}) => {
  const visible = await keyboardUp(page);
  await expect(typingKeys(page)).toBeVisible();
  await expect(page.getByRole("group", { name: "Extra keys" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Up", exact: true })).toHaveCount(0);
  // The floating view switch goes with the TopBar (tickets 262 and 814).
  await expect(page.getByRole("radiogroup", { name: "View" })).toHaveCount(0);

  const keys = await typingKeys(page).boundingBox();
  if (!keys) throw new Error("not on screen");
  // The keys sit at the bottom of the visible area, just above the keyboard.
  expect(
    Math.abs(keys.y + keys.height - (visible.top + visible.height)),
  ).toBeLessThanOrEqual(1);
  // The terminal fills the visible area above them, so the cursor line stays in sight. It refits
  // when its ResizeObserver fires, a frame after the keys show, so it is read once it has (issue
  // 326): how far its bottom reaches past the keys' top.
  const screen = page.locator(".xterm-screen");
  await expect
    .poll(async () => {
      const box = await screen.boundingBox();
      return box ? box.y + box.height - keys.y : Number.POSITIVE_INFINITY;
    })
    .toBeLessThanOrEqual(1);
  const box = await screen.boundingBox();
  if (!box) throw new Error("not on screen");
  expect(box.y).toBeGreaterThanOrEqual(visible.top);
});

test("closing the keyboard brings back the header and the extra keys", async ({
  page,
}) => {
  await keyboardUp(page);
  await expect(typingKeys(page)).toBeVisible();
  await page.evaluate(`window.__viewport({ height: window.innerHeight, offsetTop: 0 })`);
  await expect(typingKeys(page)).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Extra keys" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Up", exact: true })).toBeVisible();
});

test("rotating the phone with the keyboard up keeps the keyboard-up layout", async ({
  page,
}) => {
  await keyboardUp(page);
  await expect(typingKeys(page)).toBeVisible();
  await page.evaluate(`window.__viewport({ width: 860, height: 120, offsetTop: 0 })`);
  await expect(typingKeys(page)).toBeVisible();
  // Still above the keyboard: the row now ends at the bottom of the landscape visible area.
  await expect
    .poll(async () => {
      const keys = await typingKeys(page).boundingBox();
      return keys && Math.round(keys.y + keys.height);
    })
    .toBe(120);
});

test("a typing key keeps the terminal focused, so the keyboard stays up", async ({
  page,
}) => {
  await keyboardUp(page);
  await typingKeys(page).getByRole("button", { name: "Escape" }).click();
  await expect(terminalInput(page)).toBeFocused();
  await expect(typingKeys(page)).toBeVisible();
});

test("Close keyboard puts the keyboard away: the terminal lets go of focus and the extra keys come back (ticket 731)", async ({
  page,
}) => {
  await keyboardUp(page);
  // Typed but not sent: anything the key sent would land in the same line.
  await page.keyboard.type("one");
  // The last key of the row, after the ones the Owner already knows.
  await expect(typingKeys(page).getByRole("button").last()).toHaveAccessibleName(
    "Close keyboard",
  );
  const close = typingKeys(page).getByRole("button", { name: "Close keyboard" });
  // The press itself takes no focus, as no key's does: a phone's browser moves focus on pointer
  // down unless the page cancels it, which emulation here doesn't show (ticket 731).
  expect(
    await close.evaluate((key) => {
      const press = new PointerEvent("pointerdown", { bubbles: true, cancelable: true });
      key.dispatchEvent(press);
      return press.defaultPrevented;
    }),
  ).toBe(true);
  await close.click();

  await expect(terminalInput(page)).not.toBeFocused();
  await expect(typingKeys(page)).toHaveCount(0);
  const extraKeys = page.getByRole("group", { name: "Extra keys" });
  await expect(extraKeys).toBeVisible();
  // It sent the Session nothing: Enter sends the line exactly as typed.
  await extraKeys.getByRole("button", { name: "Enter" }).click();
  await eventually(async () => expect(h.launches()[0]?.input).toMatch(/(^|\n)one\n$/));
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

test(
  "Paste sends the clipboard as one bracketed paste",
  chromiumOnly(
    "WebKit can't grant a page clipboard permissions, so the test can't fill the clipboard",
  ),
  async ({ context, page }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await keyboardUp(page);
    await page.evaluate(`navigator.clipboard.writeText("pasted\\nlines")`);
    // The Move pasted the Prompt first; one tap adds exactly one paste.
    const before = h.launches()[0]?.pastes.length ?? 0;
    await typingKeys(page).getByRole("button", { name: "Paste" }).click();
    await eventually(async () =>
      expect(h.launches()[0]?.pastes.slice(before)).toEqual(["pasted\rlines"]),
    );
  },
);
