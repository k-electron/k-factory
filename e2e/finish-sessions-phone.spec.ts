import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { answerFinish, openGrillSession } from "./session.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens a Grill Session for "Dark mode", then picks Done for it on the board. */
async function finishFromBoard(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  await page
    .getByRole("region", { name: "Grill" })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("still running");
  return sessionId;
}

const doneChip = (page: Page) =>
  page
    .getByRole("region", { name: "Done", exact: true })
    .getByRole("button", { name: "Dark mode", exact: true });

const sessionState = async (id: string) =>
  (await h.state()).sessions.find((s) => s.id === id)?.state;
const doneAt = async () => (await h.state()).ideas[0]?.doneAt;

test("Finish leaves the Idea's running Session running, marked Finished", async ({
  page,
}) => {
  const sessionId = await finishFromBoard(page);
  await answerFinish(page, "Finish");

  await expect.poll(doneAt).toEqual(expect.any(Number));
  expect(await sessionState(sessionId)).toBe("running");
  // The sheet closes onto the board, the chip in the opened Done fold (ticket 366).
  const chip = doneChip(page);
  await expect(chip).toHaveAccessibleDescription(/Finished/);
  await chip.click();
  const history = page.getByRole("region", { name: "History" });
  // Still running, it shows Finished as its one state (ticket 836).
  await expect(history).toContainText("Finished");

  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(page.getByRole("banner")).toContainText("Finished");
});

test("Finish and close Sessions finishes the Idea and stops them, and Continue carries on later", async ({
  page,
}) => {
  const sessionId = await finishFromBoard(page);
  await answerFinish(page, "Finish and close Sessions");

  await expect.poll(doneAt).toEqual(expect.any(Number));
  await expect.poll(() => sessionState(sessionId)).toBe("stopped");

  // Continue carries on the conversation: the Spec Stage's Move resumes it.
  const conversation = h.launches()[0]?.args[1];
  await doneChip(page).click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Spec" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await expect
    .poll(() => h.launches().map((launch) => launch.args.slice(0, 2)))
    .toContainEqual(["--resume", conversation]);
});

test("Keep it at Grill neither finishes the Idea nor stops its Session", async ({
  page,
}) => {
  const sessionId = await finishFromBoard(page);
  await page.getByRole("button", { name: "Keep it at Grill" }).click();

  await expect(page.getByRole("alertdialog")).toBeHidden();
  expect(await doneAt()).toBeNull();
  expect(await sessionState(sessionId)).toBe("running");
});

test("an Idea with no running Session finishes without asking", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Search",
    },
  );
  const grill = (await h.state()).stages[0];
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: grill?.id },
  );
  await h.api("DELETE", `/api/sessions/${moved.body.sessionId}`);
  await page.goto(`${h.base}/w/${ws.body.id}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();

  await expect.poll(doneAt).toEqual(expect.any(Number));
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});
