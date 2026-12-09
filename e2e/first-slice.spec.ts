import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  // What `tailscale serve` adds in front of the server.
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("an Idea goes from the Idea queue to a running Grill Session in its terminal", async ({
  page,
}) => {
  await page.goto(h.base);

  // A Workspace for a project folder.
  await page.getByRole("button", { name: "Workspace" }).first().click();
  await page.getByLabel("Folder").fill(h.project);
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await page.getByText("alpha").first().click();

  // An Idea dropped in the Idea queue.
  await page.getByLabel("New Idea").fill("Dark mode");
  await page.getByRole("button", { name: "Add Idea" }).click();
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();

  // Moved onto the Pipeline at Grill, and a fresh Session opened there with one press.
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Grill" }).click();
  const session = page.getByRole("region", { name: "Open a Session" });
  await expect(session.getByRole("textbox")).toHaveCount(0); // no Prompt to edit here
  await session.getByRole("button", { name: "Start Session" }).click();

  // The terminal shows the Claude Code TUI (here its stand-in) in the Workspace's folder, with
  // the Grill Prompt typed into its input once it is ready, and not sent.
  await expect(page).toHaveURL(/\/s\//);
  // The Prompt can fill a phone's screen, pushing the stand-in's first line out of view.
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("/grill-with-docs");
  await expect(terminal).toContainText("Idea: Dark mode");
  await expect(terminal).not.toContainText("got:");
  expect(h.launches()[0]?.cwd).toBe(h.project);
  expect(h.launches()[0]?.input).toBe("");
});
