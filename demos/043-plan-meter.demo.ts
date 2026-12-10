import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * Ticket 168: the plan's usage on Home, in a Workspace, on a Session's page from 75% and in
 * Settings, and the Limited notice when a Session stops on the rate limit. The Owner's lines:
 * usage marks at 75% and 90% are the sensible ones.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** What the stand-in's status line reports as `rate_limits` from its next reply on. */
function rateLimits(fiveHour: number, sevenDay: number, fiveHourResetsAt: number) {
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: fiveHour, resets_at: fiveHourResetsAt },
      seven_day: {
        used_percentage: sevenDay,
        resets_at: Math.floor(Date.now() / 1000) + 3 * 86_400,
      },
    }),
  );
}

test("Plan usage", async ({ page }) => {
  const inAnHour = Math.floor(Date.now() / 1000) + 3600;
  rateLimits(62, 40, inAnHour);
  const sessionId = await openGrillSession(h, page);
  const send = async (line: string, seen = `got: ${line}`) => {
    await h.send(sessionId, line);
    await expect.poll(() => h.screen(sessionId)).toContain(seen);
  };
  /** A reply whose plan reading lands in a new second, since the newest reading stands. */
  const reply = async (line: string, fiveHour: number) => {
    await page.waitForTimeout(1000 - (Date.now() % 1000) + 50);
    await send(line);
    await expect
      .poll(async () => (await h.state()).plan.fiveHour?.usedPercentage)
      .toBe(fiveHour);
  };
  await reply("one", 62);
  const workspaceId = (await h.state()).workspaces[0]?.id;

  await chapter(page, "Plan usage", "On Home, where you check in");
  await page.goto(h.base);
  const meter = page.getByRole("banner").getByRole("meter", { name: "Plan usage" });
  await expect(meter).toHaveAttribute("aria-valuenow", "62");
  await spotlight(meter, "The fuller window: 5h 62%, calm below 75%");
  await tap(page.getByRole("button", { name: "Plan usage details" }));
  const detail = page.getByRole("dialog", { name: "Plan usage" });
  await spotlight(detail, "Both windows, when each resets, and how old the reading is");
  await page.keyboard.press("Escape");

  await chapter(page, "In a Workspace", "The same meter in its TopBar");
  await page.goto(`${h.base}/w/${workspaceId}`);
  await spotlight(
    page.getByRole("banner").getByRole("meter", { name: "Plan usage" }),
    "Account-wide, so it reads the same everywhere",
  );

  await chapter(page, "Past the lines", "75% amber, 90% red, each with words");
  rateLimits(93, 80, inAnHour);
  await reply("two", 93);
  await page.goto(`${h.base}/s/${sessionId}`);
  await spotlight(
    page.getByRole("banner").getByRole("meter", { name: "Plan usage" }),
    "From 75% it joins the Session's TopBar, short",
  );
  await tap(page.getByRole("button", { name: "Plan usage details" }));
  await spotlight(
    page.getByRole("dialog", { name: "Plan usage" }),
    "Limit soon at 93%, Nearing the limit at 80%",
  );
  await page.keyboard.press("Escape");

  await chapter(page, "Limited", "When a Session stops on the rate limit");
  const soon = Math.floor(Date.now() / 1000) + 14;
  rateLimits(100, 85, soon);
  await reply("three", 100);
  await send("/rate-limit", "rate limit reached");
  const notice = page.getByRole("status").filter({ hasText: "Limited until" });
  await expect(notice).toBeVisible();
  await spotlight(notice, "Until the window resets, over the page, nothing shifts");
  await expect(notice).toHaveCount(0, { timeout: 20_000 });
  await spotlight(
    page.getByRole("banner").getByRole("meter", { name: "Plan usage" }),
    "Gone once it resets; the week shows now",
  );

  await chapter(page, "Settings", "Both windows, at a desk");
  await page.goto(`${h.base}/settings`);
  const section = page.getByRole("region", { name: "Plan usage" });
  await section.scrollIntoViewIfNeeded();
  await spotlight(section, "Plan usage, with the same detail");
});
