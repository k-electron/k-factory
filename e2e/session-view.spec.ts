import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 146: a Session opens in the view the Owner last used on that Device. With no choice
 * yet, a phone opens the Reading view and a wide screen the Terminal view; a Session that has
 * just opened with its Prompt unsent opens in the Terminal view, where the Prompt is.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });

/** Expects the Session's page to show `name`, and only it. */
async function expectView(page: Page, name: "Reading" | "Terminal") {
  await expect(view(page, name)).toBeChecked();
  const reading = page.getByRole("region", { name: "Reading view" });
  if (name === "Reading") await expect(reading).toBeVisible();
  else await expect(reading).toBeHidden();
}

/** Opens a second Session, at Review, with no Move in the browser: as from a link or a reload. */
async function anotherSession(): Promise<string> {
  const { workspaces, stages } = await h.state();
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${workspaces[0]?.id}/ideas`,
    { title: "Search" },
  );
  const review = stages.find((stage) => stage.name === "Review");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: review?.id },
  );
  return moved.body.sessionId;
}

test("a Move opens its Session in the Terminal view, where the Prompt waits unsent", async ({
  page,
}) => {
  await openGrillSession(h, page);
  await expectView(page, "Terminal");
});

test("with no choice yet, a phone opens the Reading view and a wide screen the terminal", async ({
  page,
}, info) => {
  await openGrillSession(h, page);
  const sessionId = await anotherSession();
  await page.goto(`${h.base}/s/${sessionId}`);
  await expectView(page, info.project.name === "phone" ? "Reading" : "Terminal");
});

test("the view last used is kept on the Device, through a reload and for other Sessions", async ({
  page,
}) => {
  const first = await openGrillSession(h, page);
  await view(page, "Reading").click();
  await expectView(page, "Reading");

  await page.reload();
  await expectView(page, "Reading");
  const second = await anotherSession();
  await page.goto(`${h.base}/s/${second}`);
  await expectView(page, "Reading");

  await view(page, "Terminal").click();
  await page.reload();
  await expectView(page, "Terminal");
  await page.goto(`${h.base}/s/${first}`);
  await expectView(page, "Terminal");
});

test("a Move still opens the terminal after the Reading view was chosen, and the choice stays", async ({
  page,
}) => {
  const first = await openGrillSession(h, page);
  await view(page, "Reading").click();

  // Another Idea's Move, from the board, opens its Session with the Prompt unsent.
  const { workspaces } = await h.state();
  await h.api("POST", `/api/workspaces/${workspaces[0]?.id}/ideas`, { title: "Search" });
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Grill" }).click();
  // Should no Session open, say what the sheet showed instead (issue 590).
  await expect(page)
    .toHaveURL(/\/s\//)
    .catch(async (error: Error) => {
      const sheet = await page
        .getByRole("dialog")
        .allInnerTexts()
        .catch(() => []);
      throw new Error(`${error.message}\nOpen dialogs said: ${JSON.stringify(sheet)}`);
    });
  expect(page.url()).not.toContain(first);
  await expect(page.locator(".xterm-rows")).toContainText("/grill-with-docs");
  await expectView(page, "Terminal");

  await page.goto(`${h.base}/s/${first}`);
  await expectView(page, "Reading");
});

test("a Move beside the Reading view that carries on its Session shows the terminal", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "the Pipeline is beside a Session on a wide screen",
  );
  const sessionId = await openGrillSession(h, page);
  await view(page, "Reading").click();
  await expectView(page, "Reading");

  // Spec carries on the running Session and types its Prompt in, unsent.
  await page
    .getByRole("region", { name: "Pipeline" })
    .getByRole("region", { name: "Grill", exact: true })
    .getByRole("button", { name: "Dark mode" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Move to: moves the Idea" })
    .click();
  await page.getByRole("option", { name: "Spec" }).click();
  await expect(page.locator(".xterm-rows")).toContainText("/to-spec");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  // Nothing stays open. A sheet still sliding away counts until its slide ends, and two at once
  // (one leaving, one arriving) are waited out too, not failed at first sight (issue 662).
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(page.url()).toContain(sessionId);
  await expectView(page, "Terminal");
});
