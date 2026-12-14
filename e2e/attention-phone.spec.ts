import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/** #5: the board and the Idea say which Session needs the Owner. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a Session waiting for you shows on its Idea's chip and in its sheet", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  const chip = page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true });
  await expect(chip).not.toHaveAccessibleDescription(/Waiting for you/);

  await h.send(sessionId, "/ask");
  await expect(chip).toHaveAccessibleDescription(/Waiting for you/);
  await chip.click();
  await expect(page.getByRole("region", { name: "History" })).toContainText(
    "Waiting for you",
  );

  await h.send(sessionId, "/bell");
  await expect(page.getByRole("region", { name: "History" })).not.toContainText(
    "Waiting for you",
  );
  await expect(page.getByRole("region", { name: "History" })).toContainText(
    "Rang the bell",
  );
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(chip).toHaveAccessibleDescription(/Rang the bell/);
});
