import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 367 (Storyboard 8, step 4): an Idea at a Stage with no Session yet offers Start Session
 * as its sheet's one default Button, on its Session row, and a Child Idea's sheet names its
 * parent, "Under {parent}", a link to the parent's sheet.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A parent, "Search", with one decision under it on Decide; opens the child's sheet. */
async function openChildSheet(page: Page) {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const parent = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Search",
    })
  ).body.id;
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === parent)?.issue).toBe("#41"),
  );
  const decide = (await h.state()).flows.find((flow) => flow.name === "Decide");
  const child = (
    await h.api<{ id: string }>("POST", `/api/ideas/${parent}/children`, {
      title: "How do others rank?",
      flowId: decide?.id,
    })
  ).body.id;
  await page.goto(`${h.base}/w/${ws}/i/${child}`);
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "How do others rank?" })).toBeVisible();
  await untilSheetRests(page);
  return { sheet, child };
}

test("a child with no Session yet leads with Start Session, its one default, which opens Decide's Session", async ({
  page,
}) => {
  const { sheet, child } = await openChildSheet(page);
  const row = sheet.getByRole("region", { name: "Session", exact: true });
  await expect(row).toContainText("No Session yet");
  const start = row.getByRole("button", { name: "Start Session" });
  await expect(start).toHaveAttribute("data-variant", "default");
  await expect(start).toBeInViewport();
  await expect(
    sheet.locator('[data-slot="button"][data-variant="default"]:visible'),
  ).toHaveCount(1);

  await start.click();
  await expect(page).toHaveURL(/\/s\//);
  // Decide's Prompt runs to several lines, so its first can scroll out of a small terminal.
  await expect
    .poll(() => h.launches().at(-1)?.pastes[0] ?? "")
    .toMatch(/^\/grill-with-docs\n/);
  await eventually(async () =>
    expect((await h.state()).sessions.some((s) => s.ideaId === child)).toBe(true),
  );
});

test("a child's sheet says Under its parent, which opens the parent's sheet; Back returns", async ({
  page,
}) => {
  const { sheet } = await openChildSheet(page);
  await sheet.getByRole("link", { name: "Under Search" }).click();
  await expect(sheet.getByRole("heading", { name: "Search" })).toBeVisible();
  await page.goBack();
  await expect(sheet.getByRole("heading", { name: "How do others rank?" })).toBeVisible();
});

test("an Idea whose Session has exited keeps Carry on, not Start Session", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/exit");
  await eventually(async () =>
    expect((await h.state()).sessions[0]?.ending?.kind).toBe("exited"),
  );
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const row = page
    .getByRole("dialog")
    .getByRole("region", { name: "Session", exact: true });
  await expect(row.getByRole("button", { name: "Carry on" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Start Session" })).toHaveCount(0);
});
