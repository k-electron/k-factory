import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { openGrillSession, untilGrillPromptShows } from "./session.ts";

/**
 * Ticket 680: a web address Claude Code prints in a Session's terminal opens in a new tab at a
 * tap, whether it comes as a hyperlink (OSC 8, through tmux) or as plain text. The tap reaches
 * neither the terminal nor tmux, so the keyboard stays down. A drag across one only scrolls.
 * From k-bench's issues 297, 300 and 301.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  // The opened tabs stay off the network.
  await context.route("https://example.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>opened</p>" }),
  );
});

test.afterEach(async () => {
  await h.close();
});

/** Opens a Session whose stand-in has printed a hyperlink and a plain address. */
async function sessionWithLinks(page: Page) {
  const sessionId = await openGrillSession(h, page);
  await untilGrillPromptShows(h, sessionId);
  await h.send(sessionId, "/links");
  await expect(page.locator(".xterm-rows")).toContainText("docs at https://example.com");
}

/** The middle of `text` as the terminal draws it, which may split a row into many spans. */
async function whereIs(page: Page, text: string) {
  return page.evaluate((text) => {
    const rows = document.querySelector(".xterm-rows");
    if (!rows) throw new Error("no terminal");
    for (const row of Array.from(rows.children)) {
      const nodes: Text[] = [];
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode())
        nodes.push(node as Text);
      const at = nodes
        .map((node) => node.data)
        .join("")
        .replaceAll("\u00a0", " ") // the renderer draws some spaces as no-break spaces
        .indexOf(text);
      if (at < 0) continue;
      /** The text node and offset that hold character `index` of the row. */
      const place = (index: number): [Text, number] => {
        let left = index;
        for (const node of nodes) {
          if (left <= node.data.length) return [node, left];
          left -= node.data.length;
        }
        throw new Error("past the row");
      };
      const range = document.createRange();
      range.setStart(...place(at));
      range.setEnd(...place(at + text.length));
      const box = range.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }
    throw new Error(`${text} isn't drawn`);
  }, text);
}

const typingIntoTerminal = (page: Page) =>
  page.evaluate(() => document.activeElement?.closest(".xterm") != null);

for (const [name, text, address] of [
  ["a hyperlink", "pull request", "https://example.com/pr/7"],
  ["an address in plain text", "example.com/docs", "https://example.com/docs/start"],
] as const) {
  test(`a tap on ${name} opens it in a new tab, with the keyboard down`, async ({
    page,
    context,
  }) => {
    await sessionWithLinks(page);
    await page
      .locator(".xterm-helper-textarea")
      .evaluate((el) => (el as HTMLElement).blur());
    const at = await whereIs(page, text);
    const opened = context.waitForEvent("page");
    await page.touchscreen.tap(at.x, at.y);
    const tab = await opened;
    await expect.poll(() => tab.url()).toBe(address);
    expect(await typingIntoTerminal(page)).toBe(false);
  });
}

test(
  "a drag that starts on a link scrolls and opens nothing",
  chromiumOnly(THROUGH_CDP),
  async ({ page, context }) => {
    await sessionWithLinks(page);
    const tabs = context.pages().length;
    const at = await whereIs(page, "pull request");
    const cdp = await context.newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: at.x, y }],
      });
    await touch("touchStart", at.y);
    for (let step = 1; step <= 8; step++) await touch("touchMove", at.y + step * 12);
    // The finger rests before it lifts, so the drag leaves no glide for the next tap to stop.
    await page.waitForTimeout(150);
    await touch("touchEnd", at.y + 96);
    // A tap that does open one comes after: the only new tab is its.
    const plain = await whereIs(page, "example.com/docs");
    const opened = context.waitForEvent("page");
    await page.touchscreen.tap(plain.x, plain.y);
    await expect
      .poll(async () => (await opened).url())
      .toBe("https://example.com/docs/start");
    expect(context.pages().length).toBe(tabs + 1);
  },
);
