/**
 * Ticket 390 (Storyboard 17, step 3): Settings' Version has Update now, which runs the same
 * update as the hourly one. The harness's stand-in for launchd's update does what the real run
 * does, in its order: the lock and each step, the server restarting on the same port with tmux
 * untouched, then the record.
 */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { expectCalloutAt } from "./callout.ts";

let h: Harness;

test.afterEach(async () => {
  await h?.close();
});

async function start(context: import("@playwright/test").BrowserContext, updates = true) {
  h = await startHarness({ webDir: resolve("dist/web"), updates });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
}

async function openVersion(page: Page) {
  await page.goto(`${h.base}/settings?tab=k-factory`);
  const version = page.locator("section", { has: page.locator("#version") });
  await expect(version).toBeVisible();
  return version;
}

test("Update now with a newer main shows each step, then the new version", async ({
  page,
  context,
}) => {
  await start(context);
  const { body } = await h.api<{ running: { commit: string } }>("GET", "/api/version");
  const from = body.running.commit;
  const release = h.nextUpdate({ to: "def5678" });
  const version = await openVersion(page);

  await version.getByRole("button", { name: "Update now" }).click();
  const progress = version.getByRole("progressbar");
  await expect(progress).toHaveAccessibleName("Building and testing, step 2 of 3");
  // One bar for everything (issue 831): the Update's steps are drawn by the Meter.
  await expect(progress).toHaveAttribute("data-slot", "meter");
  await expect(version.getByRole("button", { name: "Update now" })).toHaveCount(0);
  release();

  await expect(version.getByRole("status")).toHaveText(
    `Updated from ${from} to def5678, just now`,
  );
  await expect(progress).toHaveCount(0);
  await expect(version.getByRole("button", { name: "Update now" })).toBeVisible();
});

test("a failing update shows why and that it went back", async ({ page, context }) => {
  await start(context);
  const { body } = await h.api<{ running: { commit: string } }>("GET", "/api/version");
  const from = body.running.commit;
  h.nextUpdate({ to: "def5678", answers: false })();
  const version = await openVersion(page);

  await version.getByRole("button", { name: "Update now" }).click();
  await expect(version.getByRole("status")).toHaveText(
    `Update failed just now: the server did not answer after moving to def5678, so it went back to ${from}. Still running ${from}`,
  );
});

test("a running Session survives the update", async ({ page, context }) => {
  await start(context);
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill");
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Dark mode",
    })
  ).body.id;
  const moved = await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea}/moves`, {
    flowId: grill?.id,
  });
  const session = moved.body.sessionId;
  const before = await h.tmux.firstPane(session);
  expect(before).toBeDefined();
  h.nextUpdate({ to: "def5678" })();
  const version = await openVersion(page);

  await version.getByRole("button", { name: "Update now" }).click();
  await expect(version.getByRole("status")).toContainText("Updated from");
  // The same pane, so the same Claude Code, still running after the server's restart.
  expect(await h.tmux.firstPane(session)).toBe(before);
  const state = await h.state();
  expect(state.sessions.find((each) => each.id === session)?.state).toBe("running");
});

test("when the update can't be started, Update now says why", async ({
  page,
  context,
}) => {
  await start(context);
  h.nextUpdate({ refuse: "Could not find service in domain" });
  const version = await openVersion(page);

  const button = version.getByRole("button", { name: "Update now" });
  await button.click();
  await expectCalloutAt(page, button, "Could not find service in domain");
});

test("a Host that isn't installed shows the Version without Update now", async ({
  page,
  context,
}) => {
  await start(context, false);
  const version = await openVersion(page);
  await expect(version.getByRole("status")).toHaveText(
    "No update has run on this Host yet",
  );
  await expect(version.getByRole("button", { name: "Update now" })).toHaveCount(0);
});
