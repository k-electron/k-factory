import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 681: a message, a reply or a code block in the Reading view copies in one tap, says
 * Copied for a moment, and moves nothing. From k-bench's issues 303, 307 and 314.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // Keeps what each tap writes, the same in every engine, without asking for a permission.
  await context.addInitScript(() => {
    const page = window as unknown as { copied: string[] };
    page.copied = [];
    if (navigator.clipboard) {
      navigator.clipboard.writeText = async (text: string) => {
        page.copied.push(text);
      };
    }
  });
});

test.afterEach(async () => {
  await h.close();
});

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const copied = (page: Page) =>
  page.evaluate(() => (window as unknown as { copied: string[] }).copied);

/** Sends `lines` to the Session and opens its Reading view once the last is written. */
async function readAfter(page: Page, sessionId: string, ...lines: string[]) {
  for (const line of lines) await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript");
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(reading(page)).toBeVisible();
}

test("a tap copies a message, a reply or a code block, says Copied, and moves nothing", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await readAfter(page, sessionId, "/transcript markdown");
  const text = reading(page);

  const reply = text.getByRole("button", { name: "Copy reply" });
  const heading = text.getByRole("heading", { name: "Made-up plan" });
  // Where the Button sits against the reply: the view may still be settling at its end.
  const place = async () => {
    const [button, top] = await Promise.all([reply.boundingBox(), heading.boundingBox()]);
    return button && top ? { x: button.x - top.x, y: button.y - top.y } : undefined;
  };
  const before = await place();
  await reply.tap();
  await expect(text.getByText("Copied", { exact: true })).toBeVisible();
  // Within a pixel: scrolling leaves sub-pixel sums, while a word pushing the layout moves it by a line.
  const after = await place();
  expect(Math.abs((after?.x ?? Number.NaN) - (before?.x ?? 0))).toBeLessThan(1);
  expect(Math.abs((after?.y ?? Number.NaN) - (before?.y ?? 0))).toBeLessThan(1);
  expect((await copied(page)).at(-1)).toContain("## Made-up plan");
  // The word goes again after a moment.
  await expect(text.getByText("Copied", { exact: true })).toBeHidden();

  await text.getByRole("button", { name: "Copy code" }).tap();
  expect((await copied(page)).at(-1)).toBe("const answer = 42;");
  // The code block looks as before: its code is still in a `pre`.
  await expect(text.locator("pre code")).toHaveText("const answer = 42;");

  await text.getByRole("button", { name: "Copy message" }).tap();
  expect((await copied(page)).at(-1)).toBe("Show me the made-up plan.");
});

test("a command in a tool call's fold copies too", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await readAfter(page, sessionId, "/transcript tools");
  const text = reading(page);
  await text.getByRole("button", { name: /^Bash git status/ }).tap();
  await text.getByRole("button", { name: "Copy code" }).first().tap();
  expect((await copied(page)).at(-1)).toBe("git status\ngit log -1");
});
