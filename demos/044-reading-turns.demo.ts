import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, swipe, webDir } from "./lib.ts";

/**
 * #140 (tickets 142 and 143): on a phone the Reading view loads older turns as the Owner
 * scrolls up, holding the turn being read in place, and shows new turns live at the bottom.
 */
let h: Harness;
let sessionId: string;

// Set up before the page opens, so the video starts on the Session itself.
test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: webDir() });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  sessionId = await grillSession(h);
  await h.send(sessionId, "/transcript many");
  await expect.poll(() => h.screen(sessionId)).toContain("wrote transcript many");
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

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const question = (page: Page, n: number) =>
  reading(page).getByText(`made-up question ${n}`, { exact: true });

/** Whether `target` shows on screen now. */
const isInView = (target: Locator) =>
  expect(target)
    .toBeInViewport({ timeout: 300 })
    .then(
      () => true,
      () => false,
    );

/** Scrolls the Reading view to its top or bottom smoothly, as a long fling would. */
const glide = (page: Page, to: "top" | "bottom") =>
  reading(page).evaluate((element, end) => {
    element.scrollTo({
      top: end === "top" ? 0 : element.scrollHeight,
      behavior: "smooth",
    });
  }, to);

test("Older turns and live turns", async ({ page }) => {
  await installOverlay(page);
  // The page of older turns waits until the viewer has seen where it will land.
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route(/\/transcript\?before=/, async (route) => {
    await held;
    await route.continue();
  });

  await page.goto(`${h.base}/s/${sessionId}`);
  await expect(question(page, 45)).toBeInViewport();
  await chapter(page, "A long conversation", "45 turns, read as a page on the phone");
  await spotlight(question(page, 45), "It opens at the latest turn");

  await chapter(page, "Scrolling up", "Older turns load as you near the top");
  await glide(page, "top");
  await expect(question(page, 26)).toBeInViewport();
  await swipe(reading(page), 300, 600);
  await spotlight(
    question(page, 26),
    "The first turn loaded so far: older ones are on the way",
  );
  release();
  await expect(question(page, 25)).toBeAttached();
  await spotlight(
    question(page, 26),
    "They landed above, and the turn you're on stayed put",
  );
  // Up past turn 25's long answer, a finger's drag at a time.
  for (let drag = 0; drag < 5 && !(await isInView(question(page, 25))); drag++)
    await swipe(reading(page), 420, 700);
  await expect(question(page, 25)).toBeInViewport();
  await spotlight(question(page, 25), "Keep scrolling for the ones before");

  await chapter(
    page,
    "Back at the bottom",
    "New turns appear as Claude Code writes them",
  );
  await glide(page, "bottom");
  await expect(question(page, 45)).toBeInViewport();
  await h.send(sessionId, "Is the plan ready?");
  const turn = reading(page)
    .locator("[data-turn]")
    .filter({ has: page.getByText("Made-up reply to: Is the plan ready?") });
  await expect(turn).toBeInViewport();
  await spotlight(turn, "Sent in the terminal, and here at once, with no reload");
});
