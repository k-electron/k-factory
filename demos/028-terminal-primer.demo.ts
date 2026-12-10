import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #125: the terminal in Primer's palette and Monaspace Neon, swapping in place with the phone. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("the terminal in Primer's palette, light and dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/red");
  await h.send(sessionId, "/print 6");
  const terminal = page.locator(".xterm");
  await expect(page.locator(".xterm-rows")).toContainText("line-006-end");

  await chapter(
    page,
    "The terminal, in light",
    "Primer's palette, Monaspace Neon at 13 px",
  );
  await spotlight(terminal, "Claude Code's colours in Primer light");

  await chapter(page, "The phone switches to dark", "The Session stays connected");
  await page.emulateMedia({ colorScheme: "dark" });
  await spotlight(terminal, "Same screen, Primer dark, no reconnect");

  await page.emulateMedia({ colorScheme: "light" });
  await spotlight(terminal, "And back to light");
});
