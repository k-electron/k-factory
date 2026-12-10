/** Wide screens show the Pipeline beside the terminal (#70); narrower ones the terminal alone. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const panel = (page: Page) => page.getByRole("region", { name: "Pipeline" });

test("a wide screen shows the Pipeline beside the terminal, with this Idea marked", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await openGrillSession(h, page);
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText([
      /^Idea queue/,
      /^Grill/,
      /^Chart/,
      /^Wayfind/,
      /^Prototype/,
      /^Research/,
      /^Decide/,
      /^Spec/,
      /^Tickets/,
      /^Build/,
      /^Review/,
      /^Retro/,
      /^Triage/,
      /^Diagnose/,
    ]);
    await expect(
      panel(page).getByRole("list", { name: "Review Routes" }).getByRole("listitem"),
    ).toHaveText(["Merged → Retro", "Back: Changes requested → Build"]);
    const grill = panel(page).getByRole("region", { name: "Grill" });
    await expect(grill.locator("[aria-current='true']")).toContainText("Dark mode");
    const terminal = await page.locator(".xterm-screen").boundingBox();
    const side = await panel(page).boundingBox();
    expect(side && terminal && side.x + side.width <= terminal.x).toBe(true);
  }
});

test("a phone or a tablet in portrait shows the terminal alone", async ({
  page,
}, info) => {
  if (info.project.name === "desktop")
    await page.setViewportSize({ width: 834, height: 1112 });
  await openGrillSession(h, page);
  await expect(page.locator(".xterm-screen")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("the panel scrolls to the Idea whose Session is open", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "wide screens only");
  await page.setViewportSize({ width: 1024, height: 600 });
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
  const review = (await h.state()).stages.find((s) => s.name === "Review");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: review?.id },
  );
  await page.goto(`${h.base}/s/${moved.body.sessionId}`);
  await expect(panel(page).locator("[aria-current='true']")).toBeInViewport();
});
