import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { answerFinish } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Workspace with "Dark mode" at `stageName`, or in the Idea queue when none is given. */
async function workspaceWithIdea(stageName?: string) {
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
  if (stageName) {
    const stage = (await h.state()).stages.find((s) => s.name === stageName);
    await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: stage?.id });
  }
  return ws.body.id;
}

/** Whether the page, or the Pipeline inside it, can scroll sideways. */
function scrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(`[document.documentElement, document.querySelector("main")]
    .some((el) => el.scrollWidth > el.clientWidth)`);
}

async function openIdea(page: Page, stageName: string) {
  await page
    .getByRole("region", { name: stageName })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
}

test("the Stages show top to bottom joined by arrows, with no sideways scroll", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea("Spec");
  await page.goto(`${h.base}/w/${wsId}`);

  const names = [
    "Idea queue",
    "Grill",
    "Chart",
    "Wayfind",
    "Prototype",
    "Research",
    "Decide",
    "Spec",
    "Tickets",
    "Build",
    "Review",
    "Retro",
    "Triage",
    "Diagnose",
  ];
  let above = -1;
  for (const name of names) {
    const box = await page.getByRole("region", { name }).boundingBox();
    expect(box?.y).toBeGreaterThan(above);
    above = box?.y ?? Number.POSITIVE_INFINITY;
  }
  await expect(page.locator('[data-slot="pipeline-arrow"]')).toHaveCount(
    names.length - 1,
  );
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Spec" })).toContainText("Dark mode");
  expect(await scrollsSideways(page)).toBe(false);
});

test("a long Idea title wraps rather than scrolling the page sideways", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea();
  await h.api("POST", `/api/workspaces/${wsId}/ideas`, {
    title: `Rename${"Everything".repeat(8)}`,
  });
  await page.goto(`${h.base}/w/${wsId}`);
  await expect(page.getByRole("region", { name: "Idea queue" })).toContainText("Rename");
  expect(await scrollsSideways(page)).toBe(false);
});

test("tapping an Idea offers the next Stage first, and the Move lands in the terminal", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Idea queue");
  const sheet = page.getByRole("dialog");
  const next = sheet.getByRole("button", { name: "Move to Grill" });
  const nextBox = await next.boundingBox();
  const pickerBox = await sheet.getByLabel("Stage").boundingBox();
  expect(nextBox?.y).toBeLessThan(pickerBox?.y ?? 0);
  await next.click();
  await expect(page).toHaveURL(/\/s\//);
});

test("an Idea's menu offers its Stage's Routes first, then every place", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea("Grill");
  await page.goto(`${h.base}/w/${wsId}`);
  await page.getByRole("button", { name: "Actions for Dark mode" }).click();
  await expect(page.getByRole("menuitem").first()).toHaveText("Move to Spec");
  await page.getByRole("menuitem", { name: "Move to", exact: true }).click();
  await expect(page.getByRole("menuitemradio")).toHaveText([
    "Idea queue",
    "Grill",
    "Chart",
    "Wayfind",
    "Prototype",
    "Research",
    "Decide",
    "Spec",
    "Tickets",
    "Build",
    "Review",
    "Retro",
    "Triage",
    "Diagnose",
    "Done",
  ]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Actions for Dark mode" }).click();
  await page.getByRole("menuitem").first().click();
  await expect(page).toHaveURL(/\/s\//);
});

test("at Retro the first offer is Finish", async ({ page }) => {
  const wsId = await workspaceWithIdea("Retro");
  await page.goto(`${h.base}/w/${wsId}`);
  await page.getByRole("button", { name: "Actions for Dark mode" }).click();
  await expect(page.getByRole("menuitem").first()).toHaveText("Finish");
  await page.keyboard.press("Escape");
  await openIdea(page, "Retro");
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await answerFinish(page); // its Session still runs, so Finish asks first (#84)
  await expect(page.getByRole("dialog")).toContainText("Done ·");
});
