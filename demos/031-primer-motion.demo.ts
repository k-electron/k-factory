import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #127: Sheets open and close with Primer's motion, and a Move slides the Idea to its new Stage. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

async function moveTo(page: Page, idea: string, name: string) {
  const to = (await h.state()).stages.find((s: { name: string }) => s.name === name)?.id;
  await h.api("POST", `/api/ideas/${idea}/moves`, { to });
  await expect(
    page
      .getByRole("region", { name, exact: true })
      .getByRole("button", { name: "Faster sync", exact: true }),
  ).toBeVisible();
}

test("Primer motion", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Faster sync",
    })
  ).body.id;
  await page.goto(`${h.base}/w/${ws}`);
  await moveTo(page, idea, "Grill");
  const chip = page.getByRole("button", { name: "Faster sync", exact: true });

  await chapter(page, "Sheets", "Open in 300 ms, close in 200 ms, Primer's easing");
  await tap(chip);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(800);

  await chapter(page, "A Move", "The Idea slides from Grill down to Spec");
  await moveTo(page, idea, "Spec");
  await spotlight(
    page.getByRole("region", { name: "Spec", exact: true }),
    "Landed in Spec",
  );

  await chapter(page, "Reduced motion", "The phone asks for less motion: nothing slides");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await tap(chip);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.keyboard.press("Escape");
  await moveTo(page, idea, "Tickets");
  await spotlight(
    page.getByRole("region", { name: "Tickets", exact: true }),
    "In Tickets at once",
  );
});
