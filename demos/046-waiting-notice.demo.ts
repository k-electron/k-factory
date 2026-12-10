import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * #140 (ticket 145): while the Session is Waiting, a notice lies over the Reading view and
 * "Answer in terminal" goes to the question. The view never switches by itself.
 */
let h: Harness;
let sessionId: string;
const LINES = [
  "Dark mode should follow the system setting.",
  "Add a toggle in Settings too.",
  "Tidy up the theme colours while you're there.",
];

// Set up before the page opens, so the video starts on the Session itself.
test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  sessionId = await grillSession(h);
  // A few turns to read, which also sends the Grill Prompt away.
  for (const line of LINES) {
    await h.send(sessionId, line);
    await expect.poll(() => h.screen(sessionId)).toContain(`got: ${line}`);
  }
});

test.afterEach(async ({ page }) => {
  // The video ends with the demo, before the server goes.
  await page.close();
  await h.close();
});

/** A Grill Session for a new Idea, moved there without the browser, its Prompt typed in. */
async function grillSession(h: Harness): Promise<string> {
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
  const grill = (await h.state()).stages.find((stage) => stage.name === "Grill");
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    { to: grill?.id },
  );
  const id = moved.body.sessionId;
  await expect.poll(() => h.screen(id)).toContain("/grill-with-docs");
  return id;
}

const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const notice = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Claude Code is asking something" });

test("The Waiting notice", async ({ page }) => {
  await installOverlay(page);
  await page.goto(`${h.base}/s/${sessionId}`);
  const latest = reading(page)
    .locator("[data-turn]")
    .filter({ has: page.getByText(`Made-up reply to: ${LINES[2]}`) });
  await expect(latest).toBeVisible();

  await chapter(page, "Reading along", "Claude Code works, and then stops to ask");
  await spotlight(latest, "Reading Claude's latest reply on the phone");
  await pause(1200);
  await h.send(sessionId, "/ask");
  await expect(notice(page)).toBeVisible();
  await pause(800);
  await spotlight(notice(page), "Waiting for you: it says so over the page");
  await spotlight(
    view(page, "Reading"),
    "Still the Reading view: it never switches by itself",
  );

  await chapter(page, "Answer in terminal", "One tap to the question");
  await tap(notice(page).getByRole("button", { name: "Answer in terminal" }));
  await expect(view(page, "Terminal")).toBeChecked();
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("Do you want to proceed?");
  await spotlight(
    terminal.getByText("Do you want to proceed?"),
    "Claude Code's question, ready for your answer",
  );
});
