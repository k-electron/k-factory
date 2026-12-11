import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 185: the Owner picks up where they left off (ux principles 8 and 15, design language
 * 3.9). This Device keeps the Add Idea field's text until the Idea exists, and which Done
 * stops are open, across a reload.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

async function workspace(): Promise<string> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  return ws.body.id;
}

const stop = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const newIdea = (page: Page) => page.getByRole("textbox", { name: "New Idea" });

test("an Idea title typed and not added outlives a reload", async ({ page }) => {
  await page.goto(`${h.base}/w/${await workspace()}`);
  await newIdea(page).fill("Half a thought");
  await page.reload();
  await expect(newIdea(page)).toHaveValue("Half a thought");
});

test("once the Idea is added, its title doesn't come back on a reload", async ({
  page,
}) => {
  await page.goto(`${h.base}/w/${await workspace()}`);
  await newIdea(page).fill("Sync");
  await page.getByRole("button", { name: "Add Idea" }).click();
  await expect(
    stop(page, "Idea queue").getByRole("button", { name: /Sync/ }),
  ).toBeVisible();
  await expect(newIdea(page)).toHaveValue("");
  await page.reload();
  await expect(
    stop(page, "Idea queue").getByRole("button", { name: /Sync/ }),
  ).toBeVisible();
  await expect(newIdea(page)).toHaveValue("");
});

test("Done opened stays open across a reload, and folded again stays folded", async ({
  page,
}) => {
  const ws = await workspace();
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Search",
  });
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id });
  await h.api("POST", `/api/ideas/${idea.body.id}/finish`, { stopSessions: true });
  await page.goto(`${h.base}/w/${ws}`);
  const finished = stop(page, "Done").getByRole("button", { name: /Search/ });
  await expect(finished).toBeHidden();

  await stop(page, "Done").getByRole("button", { name: /Done/ }).click();
  await expect(finished).toBeVisible();
  await page.reload();
  await expect(finished).toBeVisible();

  await stop(page, "Done").getByRole("button", { name: /Done/ }).click();
  await expect(finished).toBeHidden();
  await page.reload();
  await expect(stop(page, "Done")).toContainText("1");
  await expect(finished).toBeHidden();
});
