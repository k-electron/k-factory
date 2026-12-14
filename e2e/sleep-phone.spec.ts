import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { showThePage, sleepableSockets } from "./network.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 392: after an iPhone sleeps, its socket can look open while it is dead. The page asks
 * as it wakes, leaves a socket that doesn't answer, and the keys typed meanwhile reach Claude
 * Code once.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("keys typed on wake into a socket that died in its sleep reach Claude Code once", async ({
  page,
}) => {
  const sockets = await sleepableSockets(page);
  await openGrillSession(h, page);
  expect(sockets.opened()).toBe(1);

  // The phone sleeps; its socket dies without closing.
  await showThePage(page, "hidden");
  sockets.silence();
  await showThePage(page, "visible");
  const keys = page.locator(".xterm-helper-textarea");
  await keys.press("a");
  await keys.press("b");
  await keys.press("c");
  await keys.press("Enter");

  // The dead socket doesn't answer, so the page opens another and sends the keys on it.
  await expect.poll(() => sockets.opened(), { timeout: 6000 }).toBe(2);
  await expect.poll(() => h.launches()[0]?.input).toMatch(/Idea: Dark modeabc\n$/);
});

test("keys the server took whose acknowledgements were lost aren't typed twice", async ({
  page,
}) => {
  const sockets = await sleepableSockets(page);
  await openGrillSession(h, page);

  // The keys get through; nothing comes back.
  sockets.silence({ toPage: true });
  const keys = page.locator(".xterm-helper-textarea");
  await keys.press("a");
  await keys.press("b");
  await keys.press("c");
  await keys.press("Enter");
  await expect.poll(() => h.launches()[0]?.input).toMatch(/Idea: Dark modeabc\n$/);

  // With no acknowledgement the page opens another socket and sends them again there.
  await expect.poll(() => sockets.opened(), { timeout: 6000 }).toBe(2);
  await expect(
    page.getByRole("status").filter({ hasText: "Reconnecting…" }),
  ).toBeHidden();
  await pause(1000);
  expect(h.launches()[0]?.input).toMatch(/Idea: Dark modeabc\n$/);
});
