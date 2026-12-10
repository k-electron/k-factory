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

test("a conversation that couldn't be found says so, on the page and in the History (#150)", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "hello");
  await expect(page.locator(".xterm-rows")).toContainText("got: hello");
  const first = h.launches()[0];
  process.kill(first?.pid as number, "SIGKILL");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  h.loseConversation(first?.args[1] as string);

  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(page.locator(".xterm-rows")).toContainText("Carry on where you stopped.");
  const notice = "Its conversation couldn't be found, so this is a new one.";
  await expect(page.getByText(notice)).toBeVisible();

  await page.getByRole("button", { name: "Back" }).click();
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem").last()).toContainText(notice);
});
