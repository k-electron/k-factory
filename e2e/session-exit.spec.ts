import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { showTerminal } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("when Claude Code exits, the terminal says so and Close removes its pane", async ({
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: grill?.id },
  );
  const sessionId = moved.body.sessionId;

  await page.goto(`${h.base}/s/${sessionId}`);
  await showTerminal(page);
  await expect(page.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+U"); // clears the Grill Prompt from Claude Code's input
  await page.keyboard.type("/exit");
  await page.keyboard.press("Enter");

  await expect(page.locator(".xterm-rows")).toContainText("fake claude exited");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await expect(page.getByText("Its exit code was 0.")).toBeVisible();

  // Opened again later, the Exited Session still shows Claude Code's last words.
  await page.reload();
  await expect(page.locator(".xterm-rows")).toContainText("fake claude exited");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await page.getByRole("button", { name: "Close Session", exact: true }).click();

  await expect(page).not.toHaveURL(/\/s\//);
  expect(await h.tmux.hasSession(sessionId)).toBe(false);
});
