import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { recordMotion, shiftDuring } from "./motion.ts";
import { networkSwitch } from "./network.ts";
import { openGrillSession, showTerminal } from "./session.ts";

/**
 * Ticket 190 (Storyboards 2, 3, 4 and 11): the Session page holds still. A notice that arrives
 * slides in over the top, a view switch cross-fades, and neither moves the page nor resizes the
 * Session; a short drop in the connection shows no Reconnecting badge.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });

/** The Session's tmux size, once its terminal has sized it. */
async function sized(sessionId: string) {
  let size = { cols: 0, rows: 0 };
  await eventually(async () => {
    size = await h.paneSize(sessionId);
    expect(size.rows).toBeGreaterThan(0);
  });
  return size;
}

for (const where of ["Terminal", "Reading"] as const) {
  test(`in the ${where} view, the Exited notice arrives without moving the page or resizing the Session`, async ({
    page,
  }) => {
    const sessionId = await openGrillSession(h, page);
    await h.send(sessionId, "first");
    if (where === "Terminal") await showTerminal(page);
    else await view(page, "Reading").click();
    await pause(800);
    const before = await sized(sessionId);
    const shift = await shiftDuring(
      page,
      async () => {
        await h.send(sessionId, "/exit");
        await expect(page.getByText("Claude Code has exited")).toBeVisible();
      },
      800,
    );
    expect(shift).toBeLessThan(0.001);
    expect(await h.paneSize(sessionId)).toEqual(before);
  });
}

test("a view switch, either way, moves nothing on the page and never resizes the Session", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "first");
  await showTerminal(page);
  await pause(800);
  const before = await sized(sessionId);
  for (const to of ["Reading", "Terminal", "Reading"] as const) {
    const shift = await shiftDuring(page, async () => {
      await view(page, to).click();
      await expect(view(page, to)).toBeChecked();
    });
    expect(shift, `to ${to}`).toBeLessThan(0.001);
    expect(await h.paneSize(sessionId), `to ${to}`).toEqual(before);
  }
});

test("a 300 ms drop in the connection shows no Reconnecting badge", async ({ page }) => {
  const network = await networkSwitch(page);
  await openGrillSession(h, page);
  await showTerminal(page);
  const badge = page.getByRole("status").filter({ hasText: "Reconnecting…" });
  await expect(badge).toBeHidden();
  let seen = false;
  const watching = (async () => {
    for (let i = 0; i < 20; i++) {
      if (await badge.isVisible()) seen = true;
      await pause(50);
    }
  })();
  await network.drop();
  await pause(300);
  network.restore();
  await page.evaluate('window.dispatchEvent(new Event("online"))');
  await watching;
  expect(seen).toBe(false);
});

test("the Exited notice is a flat band the page's full width, so the terminal never shows at its sides", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "first");
  await showTerminal(page);
  await h.send(sessionId, "/exit");
  const notice = page.getByRole("status").filter({ hasText: "Claude Code has exited" });
  await expect(notice).toBeVisible();
  await pause(600);
  const box = await notice.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(width);
});
