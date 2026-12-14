/**
 * Ticket 265: a Stage's Prompt is edited on a phone without the page zooming in, with the whole
 * Prompt in view. iOS Safari zooms the page when a field under 16 px takes focus, so every field
 * the Owner types into is at least 16 px on a coarse pointer, at any width (design language 1.2,
 * 1.3: input, not width, decides touch). On a fine pointer a Prompt is in the Code style, 13 px.
 */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const fontSize = (field: Locator) =>
  field.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));

const fontFamily = (field: Locator) =>
  field.evaluate((element) => getComputedStyle(element).fontFamily);

async function stageNamed(name: string) {
  const stage = (await h.state()).stages.find((s) => s.name === name);
  if (!stage) throw new Error(`No Stage named ${name}`);
  return stage;
}

/** Opens the editor of the Stage named `name` at its address, and gives the sheet. */
async function openStage(page: Page, name: string) {
  const stage = await stageNamed(name);
  await page.goto(`${h.base}/settings/stages/${stage.id}`);
  const editor = page.getByRole("dialog", { name });
  await expect(editor).toBeVisible();
  return editor;
}

/** Opens an Idea's sheet in a new Workspace, and gives the sheet. */
async function openIdea(page: Page) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: "Dark mode" });
  // With its Issue opened, so the sheet shows the Issue's row, its field behind Change.
  await expect.poll(async () => (await h.state()).ideas[0]?.issue).toBeTruthy();
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  return sheet;
}

/** The sheet's field by its label; the Issue's opens with Change (ticket 256). */
async function sheetField(sheet: Locator, label: string): Promise<Locator> {
  if (label === "Issue")
    await sheet.getByRole("button", { name: "Change the Issue" }).click();
  return sheet.getByLabel(label, { exact: true });
}

test("on a phone, a Stage's Prompt and Return Prompt are typed at 16 px in the code font, so the page doesn't zoom", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "a coarse pointer");
  // Grill carries on its conversation, so it has a Return Prompt too.
  const editor = await openStage(page, "Grill");
  for (const label of ["Prompt", "Return Prompt"]) {
    const field = editor.getByLabel(label, { exact: true });
    expect(await fontSize(field), label).toBeGreaterThanOrEqual(16);
    expect(await fontFamily(field), label).toContain("Monaspace Neon");
  }
});

test("on a phone, a Prompt of 20 lines shows in full, and only the sheet scrolls", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "a coarse pointer");
  const grill = await stageNamed("Grill");
  const lines = Array.from({ length: 20 }, (_, i) => `Line ${i + 1} of the Prompt.`);
  await h.api("PATCH", `/api/stages/${grill.id}`, { prompt: lines.join("\n") });
  const editor = await openStage(page, "Grill");
  const field = editor.getByLabel("Prompt", { exact: true });
  await expect(field).toHaveValue(lines.join("\n"));
  const { scrollHeight, clientHeight } = await field.evaluate((element) => ({
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(scrollHeight).toBeLessThanOrEqual(clientHeight + 1);
});

test("on a phone turned sideways, past the wide-screen width, every field still types at 16 px", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "a coarse pointer");
  // A phone on its side is wider than 768 px, but it is still touched, not pointed at.
  await page.setViewportSize({ width: 915, height: 412 });
  const editor = await openStage(page, "Grill");
  for (const label of ["Name", "Prompt", "Return Prompt"]) {
    const field = editor.getByLabel(label, { exact: true });
    expect(await fontSize(field), label).toBeGreaterThanOrEqual(16);
  }
  const sheet = await openIdea(page);
  for (const label of ["Title", "Notes", "Issue"]) {
    const field = await sheetField(sheet, label);
    expect(await fontSize(field), label).toBeGreaterThanOrEqual(16);
  }
});

test("on a wide screen with a mouse, a Prompt is in the Code style, 13 px, and other fields in Body, 16 px", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a fine pointer");
  const editor = await openStage(page, "Grill");
  for (const label of ["Prompt", "Return Prompt"]) {
    const field = editor.getByLabel(label, { exact: true });
    expect(await fontSize(field), label).toBe(13);
    expect(await fontFamily(field), label).toContain("Monaspace Neon");
  }
  // Design language 1.2: inputs are Body, whatever the pointer.
  expect(await fontSize(editor.getByLabel("Name", { exact: true }))).toBe(16);
  const sheet = await openIdea(page);
  for (const label of ["Title", "Notes", "Issue"]) {
    expect(await fontSize(await sheetField(sheet, label)), label).toBe(16);
  }
});
