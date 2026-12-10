import { resolve } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/** #50: emoji take the cells tmux gives them, so the text after them lines up. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Where, in CSS pixels from the viewport's left edge, `text` is drawn inside `terminal`. */
async function drawnLeft(terminal: Locator, text: string): Promise<number> {
  return terminal.evaluate((root, wanted) => {
    const doc = root.ownerDocument;
    const textNodes = doc.createTreeWalker(root, 4); // 4 is NodeFilter.SHOW_TEXT
    for (let node = textNodes.nextNode(); node; node = textNodes.nextNode()) {
      const at = (node.textContent ?? "").indexOf(wanted);
      if (at < 0) continue;
      const range = doc.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + wanted.length);
      return range.getBoundingClientRect().left;
    }
    throw new Error(`${wanted} is not drawn in the terminal`);
  }, text);
}

test("text after a joined emoji and a plain one is drawn where tmux puts it", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const terminal = page.locator(".xterm-rows");
  await h.send(sessionId, "/emoji");
  await expect(terminal).toContainText("smile-next");
  // The stand-in indents each second marker by 2 columns: what tmux gives each emoji.
  expect(await h.tmuxWidth("\u{1F468}\u200D\u{1F469}\u200D\u{1F467}")).toBe(2);
  expect(await h.tmuxWidth("\u{1F642}")).toBe(2);

  expect(await drawnLeft(terminal, "family-mark")).toBeCloseTo(
    await drawnLeft(terminal, "family-next"),
    0,
  );
  expect(await drawnLeft(terminal, "smile-mark")).toBeCloseTo(
    await drawnLeft(terminal, "smile-next"),
    0,
  );
});

test("cells are measured in the terminal's own font, even when it loads late", async ({
  page,
}) => {
  // Holds the font back, as a slow phone network would.
  await page.route(/monaspace-neon-.*\.woff2?$/, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  const sessionId = await openGrillSession(h, page);
  await expect(page.locator(".xterm-rows")).toHaveCSS("font-family", /Monaspace Neon/);
  // tmux's pane is as wide as the terminal holds in Monaspace Neon, not the fallback font.
  const { cell, screen } = await page.locator(".xterm-screen").evaluate((element) => {
    const canvas = element.ownerDocument.createElement("canvas").getContext("2d");
    if (!canvas) throw new Error("no canvas");
    canvas.font = '13px "Monaspace Neon"';
    return { cell: canvas.measureText("W").width, screen: element.clientWidth };
  });
  const { cols } = await h.paneSize(sessionId);
  expect(cols * cell).toBeCloseTo(screen, -1);
  expect(screen - cols * cell).toBeLessThan(cell);
});
