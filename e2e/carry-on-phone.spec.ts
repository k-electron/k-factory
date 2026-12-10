import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a Session whose tmux went away says why and carries on in one tap (#149)", async ({
  page,
}) => {
  const stopped = await openGrillSession(h, page);
  await h.tmux.killServer();

  await expect(page.getByText("This Session stopped")).toBeVisible();
  await expect(page.getByText("tmux or the Host went away")).toBeVisible();
  await page.getByRole("button", { name: "Carry on" }).click();

  await expect(page).not.toHaveURL(new RegExp(stopped));
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  // The new Session's page starts afresh: nothing of the stopped one's is left on it.
  await expect(page.getByText("This Session stopped")).toBeHidden();
  await expect(page.getByText("This Session has ended")).toBeHidden();
});

test("a Stopped Session's row in the Idea's History carries on too, and the old row reads Closed (#149)", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await h.tmux.killServer();
  await page.getByRole("button", { name: "Back" }).click();
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem").last()).toContainText("Stopped");
  await expect(history).toContainText("tmux or the Host went away");
  await history.getByRole("button", { name: "Carry on" }).click();

  await expect(page).toHaveURL(/\/s\//);
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  await page.getByRole("button", { name: "Back" }).click();
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  await expect(history.getByRole("listitem").nth(-2)).toContainText("Closed");
  await expect(history.getByRole("listitem").last()).toContainText("Running");
});
