import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #101: back on Grill from a detour, the grilling is pointed at what came back. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** Taps the Idea's chip and then the Route named `name` in its sheet. */
async function takeRoute(page: Page, name: RegExp, caption: string) {
  await tap(page.getByRole("button", { name: "Offline sync", exact: true }));
  const route = page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button", { name });
  await spotlight(route, caption);
  await tap(route);
  await expect(page).toHaveURL(/\/s\//);
}

test("Back on Grill, the grilling reads what the detour found", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Offline sync",
  });
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill")?.id;
  await h.api("POST", `/api/ideas/${body.id}/moves`, { to: grill });
  await page.goto(`${h.base}/w/${ws}`);

  await chapter(page, "Grilling hits a question", "Only a prototype can answer it");
  await takeRoute(page, /Needs a prototype/, "Off to a prototype");
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("/prototype");
  await spotlight(terminal, "The prototype writes its verdict to the Issue");

  await chapter(page, "Back on Grill", "The same grilling, pointed at the answer");
  await page.getByRole("button", { name: "Back" }).click();
  await takeRoute(page, /Answered/, "The prototype answered");
  await expect(terminal).toContainText("We're back on this Idea");
  await spotlight(terminal, "Read what's new on the Issue, then carry on grilling");

  await chapter(page, "In Settings", "Grill's Return Prompt, yours to edit");
  await page.goto(`${h.base}/settings`);
  const returnPrompt = page
    .getByRole("list", { name: "Stages" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: /\d+\. Grill$/ }) })
    .getByLabel("Return Prompt");
  await returnPrompt.scrollIntoViewIfNeeded();
  await spotlight(returnPrompt, "Typed instead of the Prompt on a return");
});
