import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { readRepo } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto } from "./lib.ts";

/** #91: the Owner adds a decision to a wayfinder map from its sheet on the phone. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

const line = (page: Page, name: string) =>
  page
    .getByRole("tablist", { name: "Flows" })
    .getByRole("tab", { name: new RegExp(name) });

test("Add a decision to a map from the phone", async ({ page }) => {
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

  await chapter(page, "A question comes up", "Add it to the map as a decision");
  const parent = page.getByRole("button", { name: "Search", exact: true });
  await tap(parent);
  const sheet = page.getByRole("dialog");
  const decisions = sheet.getByRole("group", { name: "Add a decision" });
  await decisions.scrollIntoViewIfNeeded();
  await spotlight(decisions, "The map's sheet takes a new decision");
  await typeInto(decisions.getByRole("textbox", { name: "Decision" }), "Which index?");
  await spotlight(
    decisions.getByRole("combobox", { name: "Runs on" }),
    "It runs on Decide, Prototype or Research",
  );
  await tap(decisions.getByRole("button", { name: "Add decision" }));
  await expect(decisions.getByRole("textbox", { name: "Decision" })).toHaveValue("");
  await page.keyboard.press("Escape");

  await expect(parent).toContainText("0 of 1 children done");
  await spotlight(parent, "The map counts it at once");

  await chapter(page, "On GitHub", "As /wayfinder would file it");
  await eventually(() => {
    const repo = readRepo(h.project);
    expect(repo.issues.find((issue) => issue.number === 41)?.subIssues).toEqual([42]);
  });
  await line(page, "Decide").click();
  const child = page.getByRole("button", { name: "Which index?", exact: true });
  await expect(child).toBeVisible();
  await spotlight(child, "It starts on Decide, under its map");
  await tap(child);
  const issue = page.getByRole("dialog").getByRole("textbox", { name: "Issue" });
  await expect(issue).toHaveValue("#42");
  await spotlight(
    issue,
    "Its issue opened as a sub-issue of the map's, labelled for grilling",
  );
});
