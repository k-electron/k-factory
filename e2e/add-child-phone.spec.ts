import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { readRepo } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";

/** #91 on the phone: the Owner adds a decision to an Idea from its sheet. */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("a decision added from an Idea's sheet runs on its Flow, under its parent", async ({
  page,
}) => {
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

  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const sheet = page.getByRole("dialog");
  const decisions = sheet.getByRole("group", { name: "Add a decision" });
  await decisions.getByRole("textbox", { name: "Decision" }).fill("How do others rank?");
  // Decide comes first, as grilling is the decision wayfinder files most.
  await expect(decisions.getByRole("combobox", { name: "Runs on" })).toHaveText("Decide");
  await decisions.getByRole("combobox", { name: "Runs on" }).click();
  // Each says when to pick it, as wherever a Flow is picked (ticket 253).
  await expect(page.getByRole("option")).toHaveText([
    "DecideOne decision of a map, grilled on its own",
    "PrototypeA question a quick prototype answers",
    "ResearchA question reading up answers",
  ]);
  await expect(page.getByRole("option").locator("[data-flow-dot]")).toHaveCount(3);
  await page.getByRole("option", { name: /^Research/ }).click();
  await decisions.getByRole("button", { name: "Add decision" }).click();
  await expect(decisions.getByRole("textbox", { name: "Decision" })).toHaveValue("");
  await page.keyboard.press("Escape");

  await expect(page.getByRole("button", { name: "Search", exact: true })).toContainText(
    "0 of 1 children done",
  );
  await page.getByRole("tab", { name: /Research/ }).click();
  const child = page.getByRole("button", { name: "How do others rank?", exact: true });
  await expect(child).toHaveAccessibleDescription(/Child of Search/);
  await eventually(() => {
    const repo = readRepo(h.project);
    expect(repo.issues.find((issue) => issue.number === 41)?.subIssues).toEqual([42]);
    expect(repo.issues.find((issue) => issue.number === 42)?.labels).toContain(
      "wayfinder:research",
    );
  });
});
