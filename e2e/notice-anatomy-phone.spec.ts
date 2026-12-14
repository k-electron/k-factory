import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession, showTerminal } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 478 (#183, design language 3.2): every notice has an icon, a title, then its words and
 * actions, and is polite unless work failed. Its dismiss X is at the target size, and no status
 * region sits inside another, so a screen reader hears each notice once.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const sessionOf = async (id: string) =>
  (await h.state()).sessions.find((s) => s.id === id);

/** A Grill Session that crashed with its conversation gone, carried on: a new conversation. */
async function carriedOnLost(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  const first = h.launches()[0];
  const launchedWith = first?.args[1] as string;
  process.kill(first?.pid as number, "SIGKILL");
  await eventually(async () =>
    expect((await sessionOf(sessionId))?.ending?.kind).toBe("exited"),
  );
  h.loseConversation(launchedWith);
  const carried = await h.api<{ sessionId: string }>(
    "POST",
    `/api/sessions/${sessionId}/carry-on`,
  );
  expect(carried.status).toBe(201);
  await eventually(async () =>
    expect((await sessionOf(carried.body.sessionId))?.conversationNotFound).toBe(true),
  );
  return carried.body.sessionId;
}

/** Status regions with another status region inside them. */
const nestedStatus = (page: Page) => page.locator('[role="status"] [role="status"]');

test("the lost-conversation notice has an icon and a title, and its Dismiss is a target", async ({
  page,
}) => {
  const carried = await carriedOnLost(page);
  await page.goto(`${h.base}/s/${carried}`);
  await showTerminal(page);

  const notice = page.getByRole("status").filter({ hasText: "couldn't be found" });
  await expect(notice).toBeVisible();
  await expect(notice.locator('[data-slot="alert-title"]')).toHaveText(/\S/);
  await expect(notice.locator("> svg")).toHaveCount(1);
  const dismiss = notice.getByRole("button", { name: "Dismiss" });
  const box = await dismiss.boundingBox();
  expect(tapLength(box?.width)).toBeGreaterThanOrEqual(TAP_TARGET);
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);
  await expect(nestedStatus(page)).toHaveCount(0);

  await dismiss.click();
  await expect(notice).toHaveCount(0);
});

test("an exited Session's notice is polite, with its icon and title, none nested", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  process.kill(h.launches()[0]?.pid as number, "SIGKILL");
  await eventually(async () =>
    expect((await sessionOf(sessionId))?.ending?.kind).toBe("exited"),
  );
  await page.goto(`${h.base}/s/${sessionId}`);
  await showTerminal(page);

  const notice = page.getByRole("status").filter({ hasText: "Claude Code has exited" });
  await expect(notice).toBeVisible();
  await expect(notice.locator("> svg")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(nestedStatus(page)).toHaveCount(0);
});
