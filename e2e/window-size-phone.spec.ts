import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { showThePage } from "./network.ts";
import { openGrillSession } from "./session.ts";

/** #52: only a page the Owner can see sizes a Session, so a hidden tab can't shrink the phone. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The terminal's columns and rows on `page`, as its cells measure them. */
async function terminalSize(page: Page) {
  return page.locator(".xterm-screen").evaluate((screen) => {
    const canvas = screen.ownerDocument.createElement("canvas").getContext("2d");
    if (!canvas) throw new Error("no canvas");
    canvas.font = '13px "JetBrains Mono"';
    const rows = screen.parentElement?.querySelectorAll(".xterm-rows > div").length ?? 0;
    return { cols: Math.round(screen.clientWidth / canvas.measureText("W").width), rows };
  });
}

test("a hidden page doesn't size the Session, and a page that becomes visible claims it", async ({
  page,
  context,
}) => {
  const sessionId = await openGrillSession(h, page);
  const phone = await terminalSize(page);
  await expect.poll(() => h.paneSize(sessionId)).toEqual(phone);

  // A second tab, smaller and hidden, opens the same Session.
  const tab = await context.newPage();
  await tab.setViewportSize({ width: 320, height: 500 });
  await tab.addInitScript(
    'Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true })',
  );
  await tab.goto(page.url());
  await expect(tab.locator(".xterm-rows")).toContainText("/grill-with-docs");
  const small = await terminalSize(tab);
  expect(small.cols).toBeLessThan(phone.cols);
  await tab.waitForTimeout(500);
  expect(await h.paneSize(sessionId)).toEqual(phone);

  // The tab becomes visible: the Session takes its size.
  await showThePage(tab, "visible");
  await expect.poll(() => h.paneSize(sessionId)).toEqual(small);

  // Back on the phone, which wakes: the Session takes the phone's size again.
  await showThePage(page, "hidden");
  await showThePage(page, "visible");
  await expect.poll(() => h.paneSize(sessionId)).toEqual(phone);
});
