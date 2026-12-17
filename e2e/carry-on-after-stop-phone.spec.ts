import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { sendAndWait } from "./session.ts";

/**
 * ADR 0068: a Session that stops by itself carries on by itself in its conversation. The Idea
 * sheet's Session row says so, with the time, and Settings has the Switch.
 */
let h: Harness;

test.afterEach(async () => {
  await h.close();
});

test("the Session row says it carried on by itself after Claude Code crashed", async ({
  page,
  context,
}) => {
  h = await startHarness({ webDir: resolve("dist/web"), carryOnAfterStop: true });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body;
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws.id}/ideas`, {
      title: "Dark mode",
    })
  ).body;
  const grill = (await h.state()).stages[0];
  const { sessionId } = (
    await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
      to: grill?.id,
    })
  ).body;
  await expect.poll(() => h.screen(sessionId)).toContain("/grill-with-docs");
  await sendAndWait(h, sessionId, "hello");

  await page.goto(`${h.base}/w/${ws.id}/i/${idea.id}`);
  const row = page.getByRole("region", { name: "Session", exact: true });
  await expect(row).toBeVisible();
  await expect(row.getByText(/^Carried on by itself/)).toHaveCount(0);

  process.kill(h.launches()[0]?.pid as number, "SIGKILL");
  await expect(
    row.getByText(/^Carried on by itself after the Session stopped, /),
  ).toBeVisible({
    timeout: 10_000,
  });
});

test("Settings turns carrying on after a stop off and on", async ({ page, context }) => {
  h = await startHarness({ webDir: resolve("dist/web"), carryOnAfterStop: true });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const toggle = page.getByRole("switch", { name: "Carry on after a Session stops" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect.poll(async () => (await h.state()).settings.carryOnAfterStop).toBe(false);

  await page.reload();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect.poll(async () => (await h.state()).settings.carryOnAfterStop).toBe(true);
});
