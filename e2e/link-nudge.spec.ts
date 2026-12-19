import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openIdeaSheet, seedIdea } from "./sheet.ts";

/**
 * Ticket 856: a link that goes somewhere else nudges its trailing icon 2 px towards where it goes
 * under a mouse, at `hover`: the Idea's Issue on GitHub, its arrow up and to the right. Nothing
 * moves under a finger or with reduced motion.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** The Idea sheet's Issue row, a link to GitHub, and its trailing arrow. */
async function issueLink(page: Page) {
  const { workspaceId, ideaId } = await seedIdea(h, { title: "Export to CSV" });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === ideaId)?.issue).toBe("#41"),
  );
  const sheet = await openIdeaSheet(page, h, workspaceId, "Export to CSV");
  const link = sheet.getByRole("link", { name: /^Issue #41/ });
  return { link, arrow: link.locator("svg").last() };
}

test("under a mouse a GitHub link's arrow nudges 2 px towards GitHub, at hover", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "a phone has no hover");
  const { link, arrow } = await issueLink(page);
  await expect(arrow).toHaveCSS("translate", "none");
  await expect(arrow).toHaveCSS("transition-duration", "0.1s");
  await link.hover();
  await expect(arrow).toHaveCSS("translate", "2px -2px");
});

test("under a finger, or with reduced motion, the arrow stays where it is", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "desktop")
    await page.emulateMedia({ reducedMotion: "reduce" });
  const { link, arrow } = await issueLink(page);
  await link.hover();
  await page.waitForTimeout(200);
  await expect(arrow).toHaveCSS("translate", "none");
});
