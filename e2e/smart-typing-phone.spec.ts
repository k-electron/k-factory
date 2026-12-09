import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/** Safari on an iPhone: Smart typing is offered only there. */
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The line the stand-in was last sent, once one was. */
async function lastSent(): Promise<string | undefined> {
  return h.launches()[0]?.input.trimEnd().split("\n").at(-1);
}

/** Opens a Grill Session, focuses its terminal and clears the Grill Prompt from the input. */
async function typingInto(page: Page): Promise<void> {
  await openGrillSession(h, page);
  await page.locator(".xterm-screen").click();
  await page.keyboard.press("Control+u");
}

/** The terminal's hidden field, as the keyboard sees it. */
function field(page: Page): Promise<string> {
  return page.evaluate<string>(`document.querySelector(".xterm-helper-textarea").value`);
}

/** Replaces the field's last word as iOS's autocorrect does: one replacement input event. */
async function autocorrect(page: Page, word: string, correction: string): Promise<void> {
  await page.evaluate(`(() => {
    const field = document.querySelector(".xterm-helper-textarea");
    const at = field.value.lastIndexOf(${JSON.stringify(word)});
    field.setRangeText(${JSON.stringify(correction)}, at, at + ${word.length}, "end");
    field.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      inputType: "insertReplacementText",
      data: ${JSON.stringify(correction)},
    }));
  })()`);
}

test.describe("on an iPhone", () => {
  test.use({ userAgent: IPHONE });

  test("typed text stays in the field, where the keyboard's typing aids can see it", async ({
    page,
  }) => {
    await typingInto(page);
    await page.keyboard.type("hello");
    expect(await field(page)).toMatch(/hello$/);
  });

  test("typing, an autocorrected word and Enter reach Claude Code as the corrected line", async ({
    page,
  }) => {
    await typingInto(page);
    await page.keyboard.type("fix teh");
    await autocorrect(page, "teh", "the");
    await page.keyboard.type(" bug");
    await page.keyboard.press("Enter");
    await eventually(async () => expect(await lastSent()).toBe("fix the bug"));
  });

  test("the keyboard's curly quotes reach Claude Code as plain ASCII", async ({
    page,
  }) => {
    await typingInto(page);
    await page.keyboard.type("it\u2019s \u201cfine\u201d");
    await page.keyboard.press("Enter");
    await eventually(async () => expect(await lastSent()).toBe('it\'s "fine"'));
  });

  test("an extra key ends the typed line, so the field starts afresh", async ({
    page,
  }) => {
    await typingInto(page);
    await page.keyboard.type("abc");
    await page.getByRole("button", { name: "Tab", exact: true }).click();
    expect(await field(page)).not.toContain("abc");
  });

  test("Shift+Enter starts a new line without sending", async ({ page }) => {
    await typingInto(page);
    await page.keyboard.type("one");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("two");
    await expect(page.locator(".xterm-rows")).toContainText("two");
    expect(h.launches()[0]?.input).not.toContain("one");
    await page.keyboard.press("Enter");
    await eventually(async () =>
      expect(h.launches()[0]?.input.trimEnd().endsWith("one\ntwo")).toBe(true),
    );
  });

  test("Smart typing is on by default and its switch is remembered per Session", async ({
    page,
  }) => {
    await typingInto(page);
    const toggle = page.getByRole("button", { name: "Smart typing" });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await page.reload();
    await expect(page.getByRole("button", { name: "Smart typing" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.locator(".xterm-screen").click();
    await page.keyboard.type("plain");
    expect(await field(page)).not.toContain("plain");
  });
});

test("a phone that isn't an iPhone has no Smart typing switch", async ({ page }) => {
  await openGrillSession(h, page);
  await expect(page.getByRole("button", { name: "Enter" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Smart typing" })).toHaveCount(0);
});
