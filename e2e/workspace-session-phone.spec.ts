import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { showTerminal } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with Skills setup's Workspace Session open (ticket 199). */
async function setupOpen() {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const opened = await h.api<{ sessionId: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/skills-setup`,
  );
  return { workspaceId: ws.body.id, sessionId: opened.body.sessionId };
}

test("Skills setup's Session has its terminal page at its own address, and Back returns to the Workspace (ticket 199)", async ({
  page,
}) => {
  const { workspaceId, sessionId } = await setupOpen();
  await page.goto(`${h.base}/s/${sessionId}`);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skills setup");
  // Its Workspace under the title; the model is in the context meter's details (ticket 262).
  await expect(
    page.locator("[data-slot=topbar]").getByText("alpha", { exact: true }),
  ).toBeVisible();
  await showTerminal(page);
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");

  await page.getByRole("button", { name: "Up", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("alpha");
});

test("an Exited setup Session closes like any Session, back to its Workspace (ticket 199)", async ({
  page,
}) => {
  const { workspaceId, sessionId } = await setupOpen();
  await page.goto(`${h.base}/s/${sessionId}`);
  await showTerminal(page);
  await expect(page.locator(".xterm-rows")).toContainText("/setup-matt-pocock-skills");
  await h.send(sessionId, "/exit");

  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await page.getByRole("button", { name: "Close Session", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}$`));
  await eventually(async () => expect(await h.tmux.hasSession(sessionId)).toBe(false));
});
