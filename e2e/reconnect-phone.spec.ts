import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/** #51: after the phone sleeps or loses the network, the terminal comes back by itself. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/**
 * Passes the terminal's sockets through to the server until `drop()`, which closes the open
 * one and refuses new ones, as a sleeping phone's network would, until `restore()`.
 */
async function networkSwitch(page: Page) {
  let down = false;
  const open = new Set<{ close(): Promise<void> }>();
  await page.routeWebSocket(/\/api\/terminal\//, (ws) => {
    if (down) {
      void ws.close();
      return;
    }
    ws.connectToServer();
    open.add(ws);
    ws.onClose(() => open.delete(ws));
  });
  return {
    async drop() {
      down = true;
      for (const ws of open) await ws.close();
    },
    restore() {
      down = false;
    },
  };
}

const wakeThePage = (page: Page) =>
  page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

test("keys typed while the connection is down reach Claude Code once, in order", async ({
  page,
}) => {
  const network = await networkSwitch(page);
  await openGrillSession(h, page);
  const badge = page.getByRole("status").filter({ hasText: "Reconnecting…" });
  await expect(badge).toBeHidden();

  await network.drop();
  await expect(badge).toBeVisible();
  const keys = page.locator(".xterm-helper-textarea");
  await keys.press("a");
  await keys.press("b");
  await keys.press("c");
  // Long enough for the backoff to have grown past a second.
  await pause(2500);

  network.restore();
  await wakeThePage(page);
  await expect(badge).toBeHidden({ timeout: 800 });
  await keys.press("Enter");
  await expect.poll(() => h.launches()[0]?.input).toContain("abc\n");
  expect(h.launches()[0]?.input.split("\n")).toContain("abc");
  expect(h.launches()[0]?.input).not.toContain("abcabc");
});
