import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { lines, NARROW_PHONE } from "./lines.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 668 on the phone: while the Stage's Prompt waits typed and unsent, the Reading view says
 * so over the Compose field, and Send puts the Owner's words under the Prompt; once sent, the
 * line goes.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const compose = (page: Page) => page.getByRole("form", { name: "Compose field" });
const NOTE = "A Prompt waits unsent; Send adds your words under it.";

test("the Reading view says a Prompt waits unsent, and Send adds the words under it", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(compose(page).getByText(NOTE)).toBeVisible();

  await compose(page)
    .getByRole("textbox", { name: "Message" })
    .fill("Stream the rows first");
  await compose(page).getByRole("button", { name: "Send" }).click();
  await eventually(() =>
    expect(h.launches()[0]?.pastes.at(-1)).toBe("\n\nStream the rows first"),
  );
  await expect(compose(page).getByText(NOTE)).toHaveCount(0);
});

test("on a 360 px phone the line that a Prompt waits keeps to one line (ticket 639)", async ({
  page,
}) => {
  await page.setViewportSize(NARROW_PHONE);
  await openGrillSession(h, page);
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(compose(page).getByText(NOTE)).toBeVisible();
  expect(await lines(compose(page).getByText(NOTE))).toBe(1);
});
