import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, typeInto, webDir } from "./lib.ts";

/**
 * #140 (tickets 144 and 145): the Compose field under the Reading view sends a message into the
 * Session's Claude Code; a draft goes to the terminal's input, unsent, on a switch; and Send is
 * off while Claude Code is asking something in the terminal.
 */
let h: Harness;
let sessionId: string;

// Set up before the page opens, so the video starts on the Session itself.
test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  sessionId = await grillSession(h);
  // The Grill Prompt goes first, so Claude Code's input is empty.
  await h.send(sessionId, "Dark mode should follow the system setting.");
  await expect.poll(() => h.screen(sessionId)).toContain("got: Dark mode");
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
const compose = (page: Page) => page.getByRole("form", { name: "Compose field" });
const message = (page: Page) => compose(page).getByRole("textbox", { name: "Message" });
const send = (page: Page) => compose(page).getByRole("button", { name: "Send" });

test("The Compose field", async ({ page }) => {
  await installOverlay(page);
  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(reading(page)).toBeVisible();

  await chapter(page, "The Compose field", "Write to Claude Code from the Reading view");
  await typeInto(message(page), "Add a toggle in Settings too.");
  await spotlight(compose(page), "A plain text field, with the phone's own typing");
  await tap(send(page));
  const turn = reading(page)
    .locator("[data-turn]")
    .filter({ has: page.getByText("Made-up reply to: Add a toggle in Settings too.") });
  await expect(turn).toBeInViewport();
  await spotlight(turn, "Sent into the Session, and Claude's reply follows");

  await chapter(page, "A draft, unsent", "Switching to the terminal mid-message");
  await typeInto(message(page), "And remember the choice per");
  await tap(view(page, "Terminal"));
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("remember the choice per");
  await spotlight(
    terminal.getByText("And remember the choice per"),
    "It waits in Claude Code's input, for you to finish",
  );
  await tap(view(page, "Reading"));
  await spotlight(
    compose(page).getByText("will join this message"),
    "Back here, the field says where it went",
  );

  await chapter(
    page,
    "Claude Code asks something",
    "A question is answered in the terminal",
  );
  await h.send(sessionId, "/ask");
  await typeInto(message(page), "Thanks!");
  await expect(send(page)).toBeDisabled();
  await spotlight(
    compose(page).getByText("Answer Claude Code in the terminal first."),
    "A message now could answer it unseen",
  );
  await spotlight(send(page), "So Send is off until it's answered, and the draft stays");
});
