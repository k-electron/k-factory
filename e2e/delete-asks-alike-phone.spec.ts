import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 477 (#183, Storyboard 15, steps 2 and 3): deleting a Workspace asks as deleting an Idea
 * does (design language 3.4). Each opens from an outline Button with danger text, and its
 * question names the thing in curly quotes, confirms with a destructive `Delete …` and cancels
 * with `Keep it`, so the two read the same to the eye and to a screen reader.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

interface Asked {
  opener: { variant: string | null; colour: string; plain: string };
  title: string;
  confirm: string;
  cancel: string;
}

/** What a delete's opening Button looks like, and what its question says. */
async function askedBy(page: Page, from: Locator, opener: string): Promise<Asked> {
  const button = from.getByRole("button", { name: opener });
  const variant = await button.getAttribute("data-variant");
  const colour = await button.evaluate((el) => getComputedStyle(el).color);
  // The sheet's own text colour, which danger text must differ from.
  const plain = await from.evaluate((el) => getComputedStyle(el).color);
  await button.click();
  const question = page.getByRole("alertdialog");
  await expect(question).toBeVisible();
  const buttons = question.getByRole("button");
  const names = await buttons.allTextContents();
  const title = (await question.getByRole("heading").textContent()) ?? "";
  const cancel = names.find((n) => !n.trim().startsWith("Delete"))?.trim() ?? "";
  const confirmButton = question.locator('[data-variant="destructive"]');
  return {
    opener: { variant, colour, plain },
    title,
    confirm: ((await confirmButton.textContent()) ?? "").trim(),
    cancel,
  };
}

test("Delete Workspace asks as Delete Idea does", async ({ page }) => {
  const ws = await h.api<{ id: string; name: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  expect(idea.status).toBeLessThan(300);
  const name = (await h.state()).workspaces[0]?.name ?? "";

  await page.goto(`${h.base}/w/${ws.body.id}/i/${idea.body.id}`);
  const ideaSheet = page.getByRole("dialog", { name: "Dark mode" });
  await expect(ideaSheet).toBeVisible();
  await untilSheetRests(page);
  const deleteIdea = await askedBy(page, ideaSheet, "Delete Idea");
  await page.getByRole("alertdialog").getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await page.goto(`${h.base}/w/${ws.body.id}/settings`);
  const settings = page.getByRole("dialog").filter({ hasText: "Workspace settings" });
  await expect(settings).toBeVisible();
  await untilSheetRests(page);
  const deleteWorkspace = await askedBy(page, settings, "Delete Workspace");

  for (const [asked, thing] of [
    [deleteIdea, "Dark mode"],
    [deleteWorkspace, name],
  ] as const) {
    expect(asked.opener.variant).toBe("outline");
    expect(asked.opener.colour).not.toBe(asked.opener.plain);
    expect(asked.title).toBe(`Delete “${thing}”?`);
    expect(asked.confirm).toMatch(/^Delete/);
    expect(asked.cancel).toBe("Keep it");
  }
  expect(deleteWorkspace.opener.colour).toBe(deleteIdea.opener.colour);
  expect(deleteWorkspace.confirm).toBe("Delete Workspace");
  await expect(page.getByRole("alertdialog")).toContainText(
    "The folder on the Host is never touched.",
  );
});
