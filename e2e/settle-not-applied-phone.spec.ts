import { rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { editIssue, type FakeIssue, readRepo } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 363 (Storyboard 13, ADR 0060): a change GitHub overruled leads the Idea's sheet, with
 * its two values, Keep GitHub's as the sheet's one default, and Use mine to put the Owner's back:
 * notes after asking, a title without, a place by a Move back.
 */
let h: Harness;
let ws: string;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  ws = (await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project }))
    .body.id;
});

test.afterEach(async () => {
  await h.close();
});

const sync = () => h.api("POST", `/api/workspaces/${ws}/sync`);
const issue = () => readRepo(h.project).issues[0];

async function stageId(name: string): Promise<string> {
  const found = (await h.state()).stages.find((stage) => stage.name === name);
  if (!found) throw new Error(`No Stage ${name}`);
  return found.id;
}

/**
 * "Dark mode" at Spec on Grill, its Session open, whose board change made while GitHub was out
 * of reach GitHub overruled: `board` is the board's change, `github` GitHub's.
 */
async function overruled(
  board: Record<string, unknown> | "move to Grill",
  github: (each: FakeIssue) => void,
): Promise<string> {
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Dark mode",
    notes: "Follow the system",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const grill = (await h.state()).flows.find((flow) => flow.name === "Grill")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, {
    to: await stageId("Spec"),
    flowId: grill,
  });
  await sync();
  writeFileSync(join(h.project, "gh-silent"), "");
  if (board === "move to Grill")
    await h.api("POST", `/api/ideas/${body.id}/moves`, { to: await stageId("Grill") });
  else await h.api("PATCH", `/api/ideas/${body.id}`, board);
  editIssue(h.project, 41, github);
  await sync();
  rmSync(join(h.project, "gh-silent"), { force: true });
  await sync();
  await eventually(async () =>
    expect(
      (await h.state()).ideas.find((idea) => idea.id === body.id)?.notApplied,
    ).toHaveLength(1),
  );
  return body.id;
}

/** The Idea's sheet, opened from its chip and at rest. */
async function openSheet(page: Page): Promise<Locator> {
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

const noteIn = (sheet: Locator) =>
  sheet.getByRole("status").filter({ hasText: "wasn't applied" });

test("a notes edit GitHub overruled leads the sheet with both values, and Keep GitHub's is its one default in the first screen", async ({
  page,
}) => {
  await overruled({ notes: "Use the OS setting" }, (each) => {
    each.body = "## Spec";
  });
  const sheet = await openSheet(page);
  const note = noteIn(sheet);
  await expect(note).toContainText(
    "Your notes edit wasn't applied: the Issue's body changed on GitHub first",
  );
  await expect(note.getByRole("group", { name: "On GitHub" })).toContainText("## Spec");
  await expect(note.getByRole("group", { name: "Yours" })).toContainText(
    "Use the OS setting",
  );
  const keep = note.getByRole("button", { name: "Keep GitHub's" });
  await expect(keep).toBeInViewport({ ratio: 1 });
  await expect(keep).toHaveAttribute("data-variant", "default");
  await expect(note.getByRole("button", { name: "Use mine" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
  // The Routes step back while the record is in question.
  await expect(sheet.getByRole("button", { name: "Move to Tickets" })).toHaveAttribute(
    "data-variant",
    "outline",
  );
  // It leads the body: above the Routes.
  const [noteBox, routeBox] = [
    await note.boundingBox(),
    await sheet.getByRole("button", { name: "Move to Tickets" }).boundingBox(),
  ];
  expect(noteBox && routeBox && noteBox.y < routeBox.y).toBe(true);
});

test("Keep GitHub's takes the note and the chip's mark away, and the notes stay GitHub's", async ({
  page,
}) => {
  await overruled({ notes: "Use the OS setting" }, (each) => {
    each.body = "## Spec";
  });
  const sheet = await openSheet(page);
  await noteIn(sheet).getByRole("button", { name: "Keep GitHub's" }).click();
  await expect(noteIn(sheet)).toHaveCount(0);
  await expect(sheet.getByLabel("Notes")).toHaveValue("## Spec");
  await expect(sheet.getByRole("button", { name: "Move to Tickets" })).toHaveAttribute(
    "data-variant",
    "default",
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).not.toHaveAccessibleDescription(/A change wasn't applied/);
});

test("Use mine for notes asks first, then puts them back, and the next sync writes them to the Issue", async ({
  page,
}) => {
  await overruled({ notes: "Use the OS setting" }, (each) => {
    each.body = "## Spec";
  });
  const sheet = await openSheet(page);
  await noteIn(sheet).getByRole("button", { name: "Use mine" }).click();
  const ask = page.getByRole("alertdialog", {
    name: "Replace Dark mode's notes with yours?",
  });
  await expect(ask).toContainText(
    "The Issue's body on GitHub is replaced. GitHub keeps its edit history.",
  );
  await ask.getByRole("button", { name: "Replace notes" }).click();
  await expect(ask).toHaveCount(0);
  await expect(noteIn(sheet)).toHaveCount(0);
  await expect(sheet.getByLabel("Notes")).toHaveValue("Use the OS setting");
  await sync();
  await eventually(() => expect(issue()?.body).toBe("Use the OS setting"));
});

test("Keep GitHub's in the question changes nothing", async ({ page }) => {
  await overruled({ notes: "Use the OS setting" }, (each) => {
    each.body = "## Spec";
  });
  const sheet = await openSheet(page);
  await noteIn(sheet).getByRole("button", { name: "Use mine" }).click();
  const ask = page.getByRole("alertdialog");
  await ask.getByRole("button", { name: "Keep GitHub's" }).click();
  await expect(ask).toHaveCount(0);
  await expect(noteIn(sheet)).toBeVisible();
  await expect(sheet.getByLabel("Notes")).toHaveValue("## Spec");
});

test("Use mine for a title saves it without asking", async ({ page }) => {
  await overruled({ title: "Dark theme" }, (each) => {
    each.title = "Night mode";
  });
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Night mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await untilSheetRests(page);
  const note = noteIn(sheet);
  await expect(note.getByRole("group", { name: "On GitHub" })).toContainText(
    "Night mode",
  );
  await note.getByRole("button", { name: "Use mine" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(note).toHaveCount(0);
  await expect(sheet.getByLabel("Title")).toHaveValue("Dark theme");
  await sync();
  await eventually(() => expect(issue()?.title).toBe("Dark theme"));
});

test("Use mine for a place reads Move back to its Stage, and Moves the Idea there", async ({
  page,
}) => {
  const id = await overruled("move to Grill", (each) => {
    each.labels = ["idea", "stage:tickets"];
  });
  const sheet = await openSheet(page);
  const note = noteIn(sheet);
  await expect(note.getByRole("group", { name: "On GitHub" })).toContainText("Tickets");
  await expect(note.getByRole("group", { name: "Yours" })).toContainText("Grill");
  await note.getByRole("button", { name: "Move back to Grill" }).click();
  await eventually(async () => {
    const idea = (await h.state()).ideas.find((each) => each.id === id);
    expect(idea?.stageId).toBe(await stageId("Grill"));
    expect(idea?.notApplied).toEqual([]);
  });
});
