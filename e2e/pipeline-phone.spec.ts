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

test("the Idea's Flow shows top to bottom joined by the line, with no sideways scroll", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea("Spec");
  await page.goto(`${h.base}/w/${wsId}`);

  const names = [
    "Idea queue",
    "Grill",
    "Spec",
    "Tickets",
    "Build",
    "Review",
    "Retro",
    "Done",
  ];
  let above = -1;
  for (const name of names) {
    const box = await page.getByRole("region", { name }).boundingBox();
    expect(box?.y).toBeGreaterThan(above);
    above = box?.y ?? Number.POSITIVE_INFINITY;
  }
  // The main line joins each of the Flow's stops to the next, Done included (#95).
  await expect(page.locator("[data-line-kind=main]")).toHaveCount(names.length - 2);
  await expect(page.getByRole("tab", { name: /Grill/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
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
  const next = sheet.getByRole("button", { name: "Start Grill" });
  // Both read in one go, as the sheet may still be sliding up: Start sits above Move to, which
  // a queued Idea keeps under its fields (tickets 253, 254).
  const stage = sheet.getByRole("combobox", { name: "Move to: moves the Idea" });
  await expect
    .poll(async () => {
      const [nextBox, pickerBox] = await Promise.all([
        next.boundingBox(),
        stage.boundingBox(),
      ]);
      return (nextBox?.y ?? Infinity) < (pickerBox?.y ?? 0);
    })
    .toBe(true);
  await next.click();
  await expect(page).toHaveURL(/\/s\//);
});

test("an Idea's sheet offers its Stage's Routes first, then every place", async ({
  page,
}) => {
  const wsId = await workspaceWithIdea("Grill");
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: /^Move to/ }).first()).toHaveText(
    "Move to Spec",
  );
  await sheet.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  // Grouped by Flow (ticket 254): the Routes past the Buttons, Grill's Stops, the other Flows'
  // Stages, then the Idea queue and Done.
  await expect(page.getByRole("option")).toHaveText([
    /^Too big: chart a map → Chart/,
    /^Small: build it now → Implement/,
    /^Grill/,
    /^Spec/,
    /^Tickets/,
    /^Build/,
    /^Review/,
    /^Retro/,
    /^Chart/,
    /^Wayfind/,
    /^Prototype/,
    /^Research/,
    /^Decide/,
    /^Implement/,
    /^Triage/,
    /^Diagnose/,
    /^Idea queue/,
    /^Done/,
  ]);
});

test("at Retro the first offer is Finish", async ({ page }) => {
  const wsId = await workspaceWithIdea("Retro");
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Retro");
  await page.getByRole("dialog").getByRole("button", { name: "Finish" }).click();
  await answerFinish(page); // its Session still runs, so Finish asks first (#84)
  // The Finish closes the sheet, the chip in the opened Done fold (ticket 366).
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
  await expect.poll(async () => (await h.state()).ideas[0]?.doneAt).not.toBeNull();
});

test("an Idea's sheet deletes it, once the Owner confirms", async ({ page }) => {
  const wsId = await workspaceWithIdea("Grill");
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  await page.getByRole("dialog").getByRole("button", { name: "Delete Idea" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Dark mode");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(async () => (await h.state()).ideas).toHaveLength(0);
  await expect(page.getByRole("button", { name: "Dark mode", exact: true })).toHaveCount(
    0,
  );
});
