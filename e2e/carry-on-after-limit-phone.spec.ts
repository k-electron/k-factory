import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 656: a Session the plan's limit stopped carries on by itself once the limit resets.
 * The Idea sheet's Session row says so, with the time, and Settings has the Switch.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const CARRY_ON = "The plan's limit has reset. Carry on where you stopped.";

async function send(sessionId: string, line: string) {
  await h.send(sessionId, line);
  await expect.poll(() => h.screen(sessionId)).toContain(`got: ${line}`);
}

test("the Session row says it carried on after the plan's limit", async ({ page }) => {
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
  const resetsAt = Math.floor(Date.now() / 1000) + 3;
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: 100, resets_at: resetsAt },
      seven_day: { used_percentage: 40, resets_at: resetsAt + 86_400 },
    }),
  );
  await send(sessionId, "hello");
  await send(sessionId, "/rate-limit");

  await page.goto(`${h.base}/w/${ws.id}/i/${idea.id}`);
  const row = page.getByRole("region", { name: "Session", exact: true });
  await expect(row).toBeVisible();
  await expect(row.getByText("Carried on after the plan's limit")).toHaveCount(0);

  await expect
    .poll(() => h.screen(sessionId), { timeout: 10_000 })
    .toContain(`got: ${CARRY_ON}`);
  await expect(row.getByText(/^Carried on after the plan's limit, /)).toBeVisible();
});

test("Settings turns carrying on after the plan's limit off and on", async ({ page }) => {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const toggle = page.getByRole("switch", { name: "Carry on after the plan's limit" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect.poll(async () => (await h.state()).settings.carryOnAfterLimit).toBe(false);

  await page.reload();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect.poll(async () => (await h.state()).settings.carryOnAfterLimit).toBe(true);
});
