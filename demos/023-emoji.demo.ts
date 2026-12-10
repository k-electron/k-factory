import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #50: emoji in a Session take the cells tmux gives them, so the text after them lines up. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("emoji line up in a Session", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  await chapter(page, "Emoji in Claude's replies", "A joined family and a smiley");
  await h.send(sessionId, "/emoji");
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("smile-next");
  await spotlight(terminal, "The text after each emoji starts where tmux put it");
});
