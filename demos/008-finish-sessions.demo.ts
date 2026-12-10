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

/** Puts an Idea called `title` at Retro, which opens its Session. */
async function ideaAtRetro(wsId: string, title: string) {
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${wsId}/ideas`, {
    title,
  });
  const retro = (await h.state()).stages.find((s) => s.name === "Retro");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: retro?.id });
}

const sheet = (page: Page) => page.getByRole("dialog");
const question = (page: Page) => page.getByRole("alertdialog");

const sessionRow = (page: Page) =>
  sheet(page)
    .getByRole("region", { name: "History" })
    .getByRole("listitem")
    .filter({ hasText: "Session at" })
    .last();

/** Opens the Idea at Retro and finishes it, by its Finish Route or by picking Done. */
async function finish(page: Page, title: string, by: "route" | "picker") {
  await tap(
    page
      .getByRole("region", { name: "Retro" })
      .getByRole("button", { name: title, exact: true }),
  );
  if (by === "route") {
    await tap(
      sheet(page).getByRole("group", { name: "Routes" }).getByRole("button", {
        name: "Finish",
      }),
    );
  } else {
    await page.getByLabel("Stage").click();
    await tap(page.getByRole("option", { name: "Done" }));
  }
  await expect(question(page)).toBeVisible();
}

test("Finishing an Idea whose Session still runs", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await ideaAtRetro(ws.body.id, "Dark mode");
  await ideaAtRetro(ws.body.id, "Offline drafts");
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(
    page,
    "Finishing",
    "When an Idea's Session still runs, Finish asks first",
  );

  await finish(page, "Dark mode", "route");
  await spotlight(question(page), "Finish leaves the Session running, or stop it too");
  await tap(question(page).getByRole("button", { name: "Finish", exact: true }));
  await spotlight(sessionRow(page), "Its Session keeps running, marked Finished");
  await tap(sheet(page).getByRole("button", { name: "Close" }));

  await finish(page, "Offline drafts", "picker");
  await tap(question(page).getByRole("button", { name: "Stop its Sessions" }));
  await spotlight(
    sessionRow(page),
    "Stop its Sessions stops it; Continue can carry on its conversation later",
  );
  await tap(sheet(page).getByRole("button", { name: "Close" }));

  await tap(page.getByRole("button", { name: /Done/ }));
  await spotlight(
    page
      .getByRole("region", { name: "Done", exact: true })
      .getByRole("button", { name: "Dark mode", exact: true }),
    "On the board, a Done Idea with a running Session shows Finished",
  );
});
