import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { finger } from "./scrollback.ts";
import { openGrillSession, showTerminal } from "./session.ts";

/** #5: opening or scrolling a Waiting Session's terminal doesn't end Waiting; a key does. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test(
  "viewing and scrolling a Waiting Session leaves it Waiting until you type",
  chromiumOnly(THROUGH_CDP),
  async ({ page }) => {
    const sessionId = await openGrillSession(h, page);
    const attention = async () =>
      (await h.state()).sessions.find((session) => session.id === sessionId)?.attention;
    await page.goto(`${h.base}/`);
    await h.send(sessionId, "/print 80");
    await h.send(sessionId, "/ask");
    await expect.poll(attention).toBe("waiting");

    await page.goto(`${h.base}/s/${sessionId}`);
    await showTerminal(page);
    const terminal = page.locator(".xterm-rows");
    await expect(terminal).toContainText("Do you want to proceed?");
    // A finger drag scrolls back through mouse reports (#3).
    const { top, touch } = await finger(page);
    await touch("touchStart", top);
    for (let step = 1; step <= 10; step++) await touch("touchMove", top + step * 40);
    await touch("touchEnd", 0);
    await pause(1000);
    expect(await attention()).toBe("waiting");

    await page.locator(".xterm-helper-textarea").press("n");
    await expect.poll(attention).toBeNull();
  },
);
