import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #100: small work runs /implement on the Small line, and its Review goes back there. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

const tab = (page: Page, name: string) =>
  page
    .getByRole("tablist", { name: "Flows" })
    .getByRole("tab", { name: new RegExp(`^${name}`) });

test("Small work runs /implement on its own line", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Fix the README typo",
  });
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: grill });
  await page.goto(`${h.base}/w/${ws}`);

  await chapter(page, "Grilling shows it's small", "No spec, no tickets");
  const chip = page.getByRole("button", { name: "Fix the README typo", exact: true });
  await tap(chip);
  const small = page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button", { name: /Small: build it now/ });
  await spotlight(small, "Small work goes to Implement");
  await tap(small);

  await expect(page).toHaveURL(/\/s\//);
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("/implement");
  await spotlight(terminal, "A fresh agent, with /implement typed and not sent");

  await chapter(page, "On the board", "Its own line, after Grill");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(tab(page, "Small")).toHaveAttribute("aria-selected", "true");
  await spotlight(tab(page, "Small"), "Small: Grill → Implement → Review → Retro");

  const state = await h.state();
  const review = state.stages.find((stage) => stage.name === "Review")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: review });
  await page.reload();
  await chapter(page, "At Review", "Changes go back where the build ran");
  await tap(page.getByRole("button", { name: "Fix the README typo", exact: true }));
  const back = page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button", { name: /Changes requested/ });
  await expect(back).toHaveText("Changes requested → Implement");
  await spotlight(back, "Back to Implement, not Build");
  await page.keyboard.press("Escape");

  await tap(tab(page, "Triage"));
  await spotlight(
    page.getByRole("region", { name: "Implement", exact: true }),
    "A triaged issue runs /implement too",
  );
});
