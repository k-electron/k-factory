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

/** Sets what the page reports as its visibility, and tells it, as iOS does around a sleep. */
const showThePage = (page: Page, visibility: "visible" | "hidden") =>
  page.evaluate(`Object.defineProperty(document, "visibilityState", { value: "${visibility}", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"))`);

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

  // The network coming back while the page is hidden doesn't retry yet: the phone sleeps.
  await showThePage(page, "hidden");
  network.restore();
  await page.evaluate('window.dispatchEvent(new Event("online"))');
  await pause(600);
  await expect(badge).toBeVisible();
  // Waking it retries at once, without waiting for the backoff.
  await showThePage(page, "visible");
  await expect(badge).toBeHidden({ timeout: 800 });
  await keys.press("Enter");
  // Typed after the line the Grill preloads, once each and in order.
  await expect.poll(() => h.launches()[0]?.input).toMatch(/Idea: Dark modeabc\n$/);
});
