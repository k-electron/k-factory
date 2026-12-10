import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #84: finishing an Idea whose Session still runs asks whether to stop it. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** Puts an Idea called `title` at Review, which opens its Session. */
async function ideaAtReview(wsId: string, title: string) {
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${wsId}/ideas`, {
    title,
  });
  const review = (await h.state()).stages.find((s) => s.name === "Review");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: review?.id });
}

const sheet = (page: Page) => page.getByRole("dialog");
const question = (page: Page) => page.getByRole("alertdialog");

/** Opens the Idea at Review, takes its Finish Route, and shows the question. */
async function finish(page: Page, title: string) {
  await tap(
    page
      .getByRole("region", { name: "Review" })
      .getByRole("button", { name: title, exact: true }),
  );
  await page.getByLabel("Stage").click();
  await tap(page.getByRole("option", { name: "Done" }));
  await expect(question(page)).toBeVisible();
}

test("Finishing an Idea whose Session still runs", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await ideaAtReview(ws.body.id, "Dark mode");
  await ideaAtReview(ws.body.id, "Offline drafts");
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(
    page,
    "Finishing",
    "When an Idea's Session still runs, Finish asks first",
  );

  await finish(page, "Dark mode");
  await spotlight(question(page), "Finish leaves the Session running, or stop it too");
  await tap(question(page).getByRole("button", { name: "Finish", exact: true }));
  await spotlight(
    sheet(page)
      .getByRole("region", { name: "History" })
      .getByRole("listitem")
      .filter({ hasText: "Session at" })
      .last(),
    "Its Session keeps running, marked Finished",
  );
  await tap(sheet(page).getByRole("button", { name: "Close" }));

  await finish(page, "Offline drafts");
  await tap(question(page).getByRole("button", { name: "Stop its Sessions" }));
  await spotlight(
    sheet(page)
      .getByRole("region", { name: "History" })
      .getByRole("listitem")
      .filter({ hasText: "Session at" })
      .last(),
    "Stop its Sessions stops it; Continue can carry on its conversation later",
  );
  await tap(sheet(page).getByRole("button", { name: "Close" }));

  await tap(page.getByRole("button", { name: /Done/ }));
  await spotlight(
    page.getByRole("listitem").filter({ hasText: "Dark mode" }),
    "On the board, a Done Idea with a running Session shows Finished",
  );
});
