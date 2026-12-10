import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #91: a wayfinder map's decisions appear on the phone as child Ideas on their own lines. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** The phone coming back from the background, which makes the board sync. */
const comeBack = (page: Page) =>
  page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

const line = (page: Page, name: string) =>
  page
    .getByRole("tablist", { name: "Flows" })
    .getByRole("tab", { name: new RegExp(name) });

test("A wayfinder map's decisions as child Ideas", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Search",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const state = await h.state();
  const wayfind = state.stages.find((stage) => stage.name === "Wayfind")?.id;
  const wayfinder = state.flows.find((flow) => flow.name === "Wayfinder")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: wayfind, flowId: wayfinder });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await page.goto(`${h.base}/w/${ws}`);
  await line(page, "Wayfinder").click();

  await chapter(
    page,
    "An agent charts the map",
    "Each decision is a sub-issue on GitHub",
  );
  const index = addIssue(h.project, {
    title: "Which index?",
    labels: ["wayfinder:grilling"],
  });
  const ranking = addIssue(h.project, {
    title: "How should results rank?",
    labels: ["wayfinder:grilling"],
    blockedBy: [index],
  });
  const others = addIssue(h.project, {
    title: "How do others rank?",
    labels: ["wayfinder:research"],
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [index, ranking, others];
  });
  await comeBack(page);
  const parent = page.getByRole("button", { name: "Search", exact: true });
  await expect(parent).toContainText("0 of 3 children done");
  await spotlight(parent, "The map counts its decisions: 0 of 3 done");

  await chapter(page, "Each decision is a child Idea", "On the Flow that answers it");
  await line(page, "Decide").click();
  const first = page.getByRole("button", { name: "Which index?", exact: true });
  await expect(first).toBeVisible();
  await spotlight(first, "A grilling decision runs on Decide, and names its map");
  const locked = page.getByRole("button", {
    name: "How should results rank?",
    exact: true,
  });
  await spotlight(locked, "This one waits on Which index?, so it's locked");
  await locked.click();
  const alert = page.getByRole("dialog").getByRole("alert");
  await expect(alert).toBeVisible();
  await spotlight(alert, "It can move once that decision closes");
  await page.keyboard.press("Escape");

  await line(page, "Research").click();
  const research = page.getByRole("button", { name: "How do others rank?", exact: true });
  await spotlight(research, "A research decision runs on Research");

  await chapter(page, "A decision is made", "Its issue closes on GitHub");
  editIssue(h.project, index, (issue) => {
    issue.state = "closed";
    issue.stateReason = "completed";
  });
  await comeBack(page);
  await line(page, "Decide").click();
  await expect(locked).not.toHaveAccessibleDescription(/Waits on/);
  await spotlight(locked, "The next decision is unlocked");
  await line(page, "Wayfinder").click();
  await expect(parent).toContainText("1 of 3 children done");
  await spotlight(parent, "And the map counts it: 1 of 3 done");
});
