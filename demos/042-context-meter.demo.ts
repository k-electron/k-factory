import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * Ticket 167: a Session's context fill, on its page in either view, its Idea's sheet and its
 * chip. Each of the stand-in's replies fills 8% of its window, so four replies pass both of the
 * Owner's lines: 15% (Filling up) and 25% (Start fresh soon).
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

test("Context fill", async ({ page }) => {
  mkdirSync(join(h.root, "claude-log"), { recursive: true });
  writeFileSync(
    join(h.root, "claude-log", "rate-limits.json"),
    JSON.stringify({
      five_hour: { used_percentage: 62, resets_at: Math.floor(Date.now() / 1000) + 3600 },
      seven_day: {
        used_percentage: 40,
        resets_at: Math.floor(Date.now() / 1000) + 86_400,
      },
    }),
  );
  const sessionId = await openGrillSession(h, page);
  const reply = async (line: string) => {
    await h.send(sessionId, line);
    await expect.poll(() => h.screen(sessionId)).toContain(`got: ${line}`);
  };
  const meter = page.getByRole("banner").getByRole("meter", { name: "Context fill" });

  await chapter(page, "Context fill", "In the Session's TopBar, from the first reply");
  await spotlight(meter, "— until Claude Code has replied, never 0%");
  await reply("one");
  await expect(meter).toHaveAttribute("aria-valuenow", "8");
  await spotlight(meter, "8% of the whole window: calm, no colour");
  await reply("two");
  await expect(meter).toHaveAttribute("aria-valuenow", "16");
  await spotlight(meter, "From 15%, it turns amber: Filling up");

  await chapter(page, "The detail", "A tap, not a hover");
  await tap(page.getByRole("button", { name: "Context fill details" }));
  const detail = page.getByRole("dialog", { name: "Context fill" });
  await spotlight(detail, "Tokens, the window, the reading's age and the plan's usage");
  await page.keyboard.press("Escape");

  await chapter(page, "The Reading view", "The same TopBar, meter and all");
  const reading = page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" });
  await tap(reading);
  await expect(page.getByRole("region", { name: "Reading view" })).toBeVisible();
  await spotlight(meter, "Still 16%, while you read");
  await reply("three");
  await expect(meter).toHaveAttribute("aria-valuenow", "24");
  await spotlight(meter, "It follows each reply here too: 24%");

  await chapter(page, "The Idea sheet", "Continue or Fresh, with the fill in sight");
  await tap(page.getByRole("button", { name: "Back" }));
  await tap(page.getByRole("button", { name: "Dark mode", exact: true }));
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  await spotlight(
    sheet.locator("p", { hasText: "Continues the running Session" }),
    "Spec carries on this conversation, at 24%",
  );
  const history = sheet.getByRole("region", { name: "History" });
  await history.scrollIntoViewIfNeeded();
  await spotlight(history.getByRole("meter"), "And on the running Session's row");
  await page.keyboard.press("Escape");

  await chapter(page, "The chip", "Only once it passes 15%");
  const chip = page.getByRole("button", { name: "Dark mode", exact: true });
  await spotlight(chip, "Filling up, on the board");
  await reply("four");
  await expect(chip).toContainText("Start fresh soon");
  await spotlight(chip, "From 25%, red: Start fresh soon");
});
