import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #170: a failed action says why beside its control, and keeps what the Owner typed. */
let h: Harness;
const WHY = "The database is busy";

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

/** Why it failed: a Callout since ticket 205, an in-flow alert before it. */
const why = (page: Page) =>
  page.locator("[data-callout], [role=alert]").filter({ hasText: WHY }).first();

/** The server answers every `method` request to `path` with an error, for the demo. */
function failing(page: Page, method: string, path: RegExp) {
  return page.route(path, (route) =>
    route.request().method() === method
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: WHY }),
        })
      : route.fallback(),
  );
}

test("Failures say why", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(page, "A failed add", "The server can't save the new Idea");
  await failing(page, "POST", /\/api\/workspaces\/[^/]+\/ideas$/);
  await page.getByLabel("New Idea").fill("Faster sync");
  await tap(page.getByRole("button", { name: "Add Idea" }));
  await spotlight(why(page), "It says why, and your title is still there");
  await expect(page.getByLabel("New Idea")).toHaveValue("Faster sync");

  await chapter(page, "A failed Move", "Beside the Stage picker, in the Idea's sheet");
  await tap(page.getByRole("button", { name: "Dark mode", exact: true }));
  const sheet = page.getByRole("dialog");
  await failing(page, "POST", /\/api\/ideas\/[^/]+\/moves$/);
  await tap(sheet.getByRole("button", { name: "Start Grill" }));
  await spotlight(why(page), "Nothing moved, and it says why");

  await chapter(page, "A failed delete", "The dialog stays open until it lands");
  await failing(page, "DELETE", /\/api\/ideas\/[^/]+$/);
  await tap(sheet.getByRole("button", { name: "Delete Idea" }));
  const dialog = page.getByRole("alertdialog");
  await tap(dialog.getByRole("button", { name: "Delete" }));
  await spotlight(why(page), "Still there, with the reason");
});
