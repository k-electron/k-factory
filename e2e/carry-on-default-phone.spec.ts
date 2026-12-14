import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 427 (Storyboard 11, Carry on): while an Exited or Stopped Session's notice shows, Carry
 * on is the page's one default Button. The Compose field's Send, with nothing to send to, steps
 * back to outline, as it does while the Session is Waiting (design language 3.4).
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The Session's page in the Reading view, where the Compose field is. */
async function openReading(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "first");
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(page.getByRole("region", { name: "Reading view" })).toBeVisible();
  return sessionId;
}

/** The words of every default Button that shows. */
const defaults = (page: Page) =>
  page
    .locator('[data-slot="button"][data-variant="default"]:visible')
    .evaluateAll((all) => all.map((each) => each.textContent?.trim()));

test("an Exited Session's page has Carry on as its one default Button", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  await h.send(sessionId, "/exit");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await expect.poll(() => defaults(page)).toEqual(["Carry on"]);
});

test("a Stopped Session's page has Carry on as its one default Button", async ({
  page,
}) => {
  await openReading(page);
  await h.tmux.killServer();
  await expect(page.getByText("This Session stopped")).toBeVisible();
  await expect.poll(() => defaults(page)).toEqual(["Carry on"]);
});
