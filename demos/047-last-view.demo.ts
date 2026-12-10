import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap, webDir } from "./lib.ts";

/**
 * #140 (ticket 146): with no choice yet, a phone opens a Session in the Reading view and a wide
 * screen in the terminal; the view the Owner taps is kept on the Device, through a reload.
 */
let h: Harness;
let sessionId: string;
const phone = { width: 412, height: 839 };
// Twice the phone's size, so the wide screen fills the phone-sized video at half scale.
const wide = { width: phone.width * 2, height: phone.height * 2 };

// Set up before the page opens, so the video starts on the Session itself.
test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  sessionId = await grillSession(h);
  // The Grill Prompt goes, so the Session has a turn to read.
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

test("The view you last used", async ({ page }) => {
  expect(page.viewportSize()).toEqual(phone);
  await installOverlay(page);
  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(view(page, "Reading")).toBeChecked();

  await chapter(page, "On a phone", "A Session opens as a page to read");
  await spotlight(view(page, "Reading"), "The Reading view, with no choice made yet");

  await chapter(
    page,
    "On a wide screen",
    "The same Session opens in the terminal (shown at half size)",
  );
  await page.setViewportSize(wide);
  await page.reload();
  await expect(view(page, "Terminal")).toBeChecked();
  await expect(page.locator(".xterm-rows")).toContainText("got: Dark mode");
  // Captions would be too small to read at half size: the ring alone marks the terminal.
  await spotlight(view(page, "Terminal"), "");
  await spotlight(page.locator(".xterm-screen"), "");

  await page.setViewportSize(phone);
  await page.reload();
  await expect(view(page, "Reading")).toBeChecked();
  await chapter(page, "Back on the phone", "Tap the switch, and it's remembered");
  await tap(view(page, "Terminal"));
  await expect(page.locator(".xterm-rows")).toContainText("got: Dark mode");
  await spotlight(view(page, "Terminal"), "You chose the terminal");
  await page.reload();
  await expect(view(page, "Terminal")).toBeChecked();
  await expect(page.locator(".xterm-rows")).toContainText("got: Dark mode");
  await spotlight(
    view(page, "Terminal"),
    "After a reload it opens there, until you switch again",
  );
});
