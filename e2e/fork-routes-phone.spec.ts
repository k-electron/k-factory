/**
 * Ticket 896 (spec #894, ADR 0072): where Matt Pocock's process forks, the Idea sheet picks
 * nothing. It shows each option as a choice card, the Route's words and the driver that decides
 * it, under "Pick the next step", and one Button that reads "Pick a way" until a pick, then names
 * it. Under the Button, the line on why the Move carries on or starts fresh, and the running
 * Session's context fill with Compact first. A sixth option and on go to Move to. The Tickets
 * list says the other way to work the tickets. On a 390 x 844 phone.
 */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import {
  openIdeaSheet,
  seedIdea,
  seedWorkspace,
  untilListOpens,
  untilSheetRests,
} from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.setViewportSize({ width: 390, height: 844 });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens the sheet of "Dark mode" at `stageName`, which opens its Session. */
async function openIdea(page: Page, stageName: string): Promise<Locator> {
  const { workspaceId } = await seedIdea(h, { at: stageName });
  return openIdeaSheet(page, h, workspaceId, "Dark mode");
}

const fork = (sheet: Locator) =>
  sheet.getByRole("radiogroup", { name: "Pick the next step" });
/** The fork's one Button: "Pick a way" until a pick, then the picked Route's words. */
const take = (sheet: Locator) =>
  sheet.getByRole("group", { name: "Routes" }).getByRole("button", { disabled: false });

/** Whether `element` sits wholly inside the screen, with no scrolling. */
async function onFirstScreen(page: Page, element: Locator): Promise<boolean> {
  const box = await element.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  return box !== null && box.y >= 0 && box.y + box.height <= height;
}

/** Grill's four options, each with its driver (spec #894). */
const GRILL = [
  ["Move to Spec", "Too big for one context window: spec it"],
  ["Needs a prototype → Prototype", "A question only running code can answer"],
  ["Too big: chart a map → Chart", "Way unclear across sessions: chart a map"],
  ["Small: build it now → Implement", "Fits one context window: build it here"],
] as const;

test("Grill's sheet shows four choice cards with their drivers, none checked, and Pick a way disabled, all in the first screen", async ({
  page,
}) => {
  const sheet = await openIdea(page, "Grill");
  const options = fork(sheet).getByRole("radio");
  await expect(options).toHaveCount(4);
  for (const [index, [words, driver]] of GRILL.entries()) {
    const option = options.nth(index);
    await expect(option).toHaveAccessibleName(words);
    await expect(option).toHaveAccessibleDescription(driver);
    await expect(option).not.toBeChecked();
    await expect(sheet.getByText(driver, { exact: true })).toBeVisible();
  }
  const button = sheet.getByRole("button", { name: "Pick a way" });
  await expect(button).toBeDisabled();
  for (const each of [...(await options.all()), button])
    await expect.poll(() => onFirstScreen(page, each)).toBe(true);
});

test("picking Small: build it now makes the Button read it and take the Route to Implement, onto Small", async ({
  page,
}) => {
  const sheet = await openIdea(page, "Grill");
  await fork(sheet).getByRole("radio", { name: "Small: build it now → Implement" }).tap();
  await expect(sheet.getByRole("button", { name: "Pick a way" })).toHaveCount(0);
  const button = sheet.getByRole("button", { name: "Small: build it now → Implement" });
  await expect(button).toBeEnabled();
  await expect(button).toHaveAccessibleDescription(
    /^Fits one context window: build it here/,
  );
  await button.tap();
  await expect(page).toHaveURL(/\/s\//);
  const state = await h.state();
  const idea = state.ideas.find((each) => each.title === "Dark mode");
  expect(state.stages.find((each) => each.id === idea?.stageId)?.name).toBe("Implement");
  expect(state.flows.find((each) => each.id === idea?.flowId)?.name).toBe("Small");
  expect(state.moves.at(-1)?.routeName).toBe("Small: build it now");
});

test("each Grill option says why it carries on or starts fresh under the Button", async ({
  page,
}) => {
  const sheet = await openIdea(page, "Grill");
  const lines = [
    "Carries on: needs this conversation",
    "Fresh: a clean window per question",
    "Fresh: a clean window per question",
    "Fresh: a clean window per build",
  ];
  for (const [index, [words]] of GRILL.entries()) {
    await fork(sheet).getByRole("radio", { name: words }).tap();
    const line = lines[index] ?? "";
    const shown = sheet.getByText(line, { exact: true });
    await expect(shown).toBeVisible();
    // One line on the phone: text-xs is 16 px a line.
    expect((await shown.boundingBox())?.height).toBeLessThan(24);
    await expect(sheet.getByRole("button", { name: words })).toHaveAccessibleDescription(
      new RegExp(line),
    );
  }
});

test("a suggested Route says why it carries on", async ({ page }) => {
  const sheet = await openIdea(page, "Spec");
  const tickets = sheet.getByRole("button", { name: "Move to Tickets" });
  const line = "Carries on: needs this conversation";
  // Needs more grilling, back to Grill, carries on too, so the line shows under both.
  await expect(sheet.getByText(line, { exact: true })).toHaveCount(2);
  await expect(sheet.getByText(line, { exact: true }).first()).toBeVisible();
  const box = await sheet.getByText(line, { exact: true }).first().boundingBox();
  expect(box?.height).toBeLessThan(24);
  await expect(tickets).toHaveAccessibleDescription(new RegExp(line));
});

test("with a running Session past the line, the picked option's one carry-on line, its fill and Compact first show under the Button", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  for (const line of ["one", "two"]) {
    await h.send(sessionId, line);
    await expect(page.locator(".xterm-rows")).toContainText(`got: ${line}`);
  }
  const workspaceId = (await h.state()).workspaces[0]?.id;
  await page.goto(`${h.base}/w/${workspaceId}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Dark mode" });
  await untilSheetRests(page);
  const line = "Past your context line: compact first";
  const continuing = sheet.locator("p", { hasText: line });
  await expect(continuing).toHaveCount(0);
  await fork(sheet).getByRole("radio", { name: "Move to Spec" }).tap();
  // One line carries the reason, the fill and Compact first: a Button has two quiet lines at most.
  await expect(continuing).toHaveCount(1);
  await expect(continuing.getByRole("checkbox", { name: "Compact first" })).toBeChecked();
  await expect(continuing.getByRole("meter", { name: "Context fill" })).toBeVisible();
  await expect(sheet.getByText("Continues the running Session")).toHaveCount(0);
  const button = sheet.getByRole("button", { name: "Move to Spec" });
  await expect(button).toHaveAccessibleDescription(new RegExp(`${line}, 16%`));
  const [under, note] = await Promise.all([
    button.boundingBox(),
    continuing.boundingBox(),
  ]);
  expect(note?.y ?? 0).toBeGreaterThan((under?.y ?? 0) + (under?.height ?? 0) - 1);
});

test("a Stage with six unsuggested Routes shows five cards and the sixth in Move to with its driver", async ({
  page,
}) => {
  const { workspaceId } = await seedIdea(h, { at: "Grill" });
  const { stages } = await h.state();
  const id = (name: string) => stages.find((each) => each.name === name)?.id;
  for (const [name, to, reason] of [
    ["Look it up", "Research", "A question that reading sources answers"],
    ["One decision", "Decide", "One decision of a map, on its own"],
  ] as const) {
    const added = await h.api<{ id: string }>(
      "POST",
      `/api/stages/${id("Grill")}/routes`,
      {
        name,
        to: id(to),
      },
    );
    await h.api("PATCH", `/api/routes/${added.body.id}`, { reason });
  }
  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  await expect(fork(sheet).getByRole("radio")).toHaveCount(5);
  await expect(fork(sheet).getByRole("radio", { name: /^One decision/ })).toHaveCount(0);
  await sheet.getByRole("combobox", { name: "Move to: moves the Idea" }).tap();
  await untilListOpens(page);
  const list = page.getByRole("dialog", { name: "Places to move the Idea to" });
  await expect(
    list.getByRole("option", { name: "One decision → Decide" }),
  ).toHaveAccessibleDescription("One decision of a map, on its own. Opens a Session");
  await expect(list.getByRole("option", { name: /^Look it up/ })).toHaveCount(0);
});

test("Triage, Wayfind and Diagnose show as forks; Spec, Chart and Retro don't", async ({
  page,
}) => {
  const workspaceId = (await seedWorkspace(h)).id;
  const at = ["Triage", "Wayfind", "Diagnose", "Spec", "Chart", "Retro"];
  const ids: string[] = [];
  for (const stage of at)
    ids.push((await seedIdea(h, { title: stage, at: stage, workspaceId })).ideaId);
  for (const [index, stage] of at.entries()) {
    // Each Stage is on its own Flow's line, so the sheet opens by its address.
    await page.goto(`${h.base}/w/${workspaceId}/i/${ids[index]}`);
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("heading", { name: stage })).toBeVisible();
    await untilSheetRests(page);
    const forks = ["Triage", "Wayfind", "Diagnose"].includes(stage);
    await expect(fork(sheet), stage).toHaveCount(forks ? 1 : 0);
    if (forks)
      await expect(sheet.getByRole("button", { name: "Pick a way" })).toBeDisabled();
    else await expect(take(sheet).first(), stage).toBeVisible();
  }
});

test("a Tickets list whose rows offer Build says the other way to work the tickets above its rows", async ({
  page,
}) => {
  const workspaceId = (await seedWorkspace(h)).id;
  const { body } = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/ideas`,
    { title: "Dark mode" },
  );
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const ticket = addIssue(h.project, { title: "Add a theme switch", labels: [] });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [ticket];
  });
  await h.api("POST", `/api/workspaces/${workspaceId}/sync`);
  const tickets = (await h.state()).stages.find((stage) => stage.name === "Tickets")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: tickets });
  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  const rows = sheet.getByRole("list", { name: "Tickets" });
  await expect(rows.getByRole("button", { name: `Build #${ticket}` })).toBeVisible();
  const line = sheet.getByText("Or build one yourself, a fresh Session each", {
    exact: true,
  });
  await expect(line).toBeVisible();
  const [above, list] = await Promise.all([line.boundingBox(), rows.boundingBox()]);
  expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual((list?.y ?? 0) + 1);
});
