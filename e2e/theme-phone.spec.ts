import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

async function workspaceWithIdea() {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    { title: "Dark mode" },
  );
  return { wsId: ws.body.id, ideaId: idea.body.id };
}

/** The colour `token` computes to on this page, for comparing with what an element shows. */
function tokenColour(page: Page, token: string): Promise<string> {
  return page.evaluate<string>(`(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(${token})";
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  })()`);
}

test("the terminal is drawn in the theme's background", async ({ page }) => {
  const { ideaId } = await workspaceWithIdea();
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  const moved = await h.api<{ sessionId: string }>("POST", `/api/ideas/${ideaId}/moves`, {
    to: grill?.id,
  });
  await page.goto(`${h.base}/s/${moved.body.sessionId}`);
  await expect(page.locator(".xterm-scrollable-element")).toBeVisible();

  const background = await tokenColour(page, "--background");
  const shown = await page.evaluate<string[]>(`[
    getComputedStyle(document.querySelector(".xterm-scrollable-element")).backgroundColor,
    getComputedStyle(document.querySelector(".xterm").parentElement.parentElement).backgroundColor,
  ]`);
  expect(shown).toEqual([background, background]);
});

test("an empty Stage says so with an Empty", async ({ page }) => {
  const { wsId } = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  const empty = page
    .getByRole("region", { name: "Grill" })
    .locator('[data-slot="empty"]');
  await expect(empty).toHaveText("No Ideas here");
});

test("an Idea card is a real button, and its menu opens without opening the Idea", async ({
  page,
}) => {
  const { wsId } = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${wsId}`);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-slot="card"][role="button"]')).toHaveCount(0);

  await page.getByRole("button", { name: "Actions for Dark mode" }).click();
  await expect(page.getByRole("menuitem", { name: "Move to Grill" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.locator("button", { hasText: "Dark mode" }).first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Dark mode" })).toBeVisible();
});

test("a Workspace card is a real button that opens the Workspace", async ({ page }) => {
  await workspaceWithIdea();
  await page.goto(h.base);
  await expect(page.locator('[data-slot="card"][role="button"]')).toHaveCount(0);
  await page.getByRole("button", { name: "alpha", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/\/w\//);
});

test("tapping a card away from its title still opens it", async ({ page }) => {
  const { wsId, ideaId } = await workspaceWithIdea();
  await h.api("PATCH", `/api/ideas/${ideaId}`, { notes: "Follow the system setting" });

  await page.goto(h.base);
  // The card's button covers the line, so the tap lands on the button: force skips Playwright's
  // check that the line itself is on top.
  await page.getByText("1 in the Idea queue").click({ force: true });
  await expect(page).toHaveURL(new RegExp(`/w/${wsId}`));

  await page.getByText("Follow the system setting").click({ force: true });
  await expect(page.getByRole("dialog", { name: "Dark mode" })).toBeVisible();
});
