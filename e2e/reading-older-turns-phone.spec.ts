import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 142: scrolling up the Reading view loads older turns, a page at a time, back to the
 * conversation's first, and the turn being read stays where it is as each page lands above.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const question = (page: Page, n: number) =>
  reading(page).getByText(`made-up question ${n}`, { exact: true });

/** Opens a Session whose conversation holds 45 turns, in its Reading view. */
async function readLongConversation(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/transcript many");
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript many");
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(question(page, 45)).toBeInViewport();
  return sessionId;
}

/** Scrolls the Reading view to its top, as the Owner's finger would. */
async function scrollToTop(page: Page) {
  await reading(page).evaluate((element) => {
    element.scrollTop = 0;
  });
}

test("scrolling up pages back to the first turn, keeping the turn being read in place", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    // Pages only: following the conversation live asks for the turns `since` (ticket 143).
    if (url.pathname.endsWith("/transcript") && !url.searchParams.has("since"))
      asked.push(request.url());
  });
  await readLongConversation(page);
  // The latest page: about 20 turns, the last 20 of 45.
  await expect(question(page, 26)).toBeAttached();
  await expect(question(page, 25)).toHaveCount(0);

  // Up to the first turn shown: the page before lands above it, and nothing on screen moves.
  const shift = await shiftDuring(page, async () => {
    await scrollToTop(page);
    await expect(question(page, 25)).toBeAttached();
  });
  expect(shift).toBeLessThan(0.001);
  await expect(question(page, 26)).toBeInViewport();
  await expect(question(page, 6)).not.toBeInViewport();

  // On to the conversation's first turn, each turn shown once.
  await scrollToTop(page);
  await expect(question(page, 1)).toBeAttached();
  await expect(question(page, 6)).toBeInViewport();
  await scrollToTop(page);
  await expect(question(page, 1)).toBeInViewport();
  for (const n of [1, 5, 6, 25, 26, 45]) await expect(question(page, n)).toHaveCount(1);

  // Nothing is asked for before the first turn.
  expect(asked).toHaveLength(3);
  await scrollToTop(page);
  await page.waitForTimeout(500);
  expect(asked).toHaveLength(3);
});

test("a page of older turns that didn't load says so and loads on Try again", async ({
  page,
}) => {
  let failing = true;
  await page.route(/\/transcript\?before=/, (route) =>
    failing ? route.abort() : route.continue(),
  );
  await readLongConversation(page);

  await scrollToTop(page);
  await expect(reading(page)).toContainText("Couldn't load older turns");
  await expect(question(page, 45)).toBeAttached();

  failing = false;
  await reading(page).getByRole("button", { name: "Try again" }).click();
  await expect(question(page, 25)).toBeAttached();
  await expect(reading(page)).not.toContainText("Couldn't load older turns");
  await expect(question(page, 26)).toBeInViewport();
});

test("a conversation that didn't load says so and loads on Retry (ticket 184)", async ({
  page,
}) => {
  // The latest page only: neither the turns `since` nor an older page. The Host is out of reach
  // for every read but the one Retry starts, marked below: the view also reads again by itself
  // each time it hears the conversation change, and such a read, answered, would load it before
  // the press and take Retry away, or load it with Retry doing nothing.
  await page.route(/\/transcript$/, (route) =>
    route.request().headers()["x-retry-read"] ? route.continue() : route.abort(),
  );
  await page.addInitScript(() => {
    // Only what the press's own handler asks for, within the click's dispatch, is marked.
    let retrying = false;
    window.addEventListener(
      "click",
      (event) => {
        const button =
          event.target instanceof Element ? event.target.closest("button") : null;
        retrying = button?.textContent?.trim() === "Retry";
      },
      true,
    );
    window.addEventListener("click", () => {
      retrying = false;
    });
    const fetchAsBefore = window.fetch;
    window.fetch = (input, init) => {
      if (!retrying) return fetchAsBefore(input, init);
      const headers = new Headers(init?.headers);
      headers.set("x-retry-read", "1");
      return fetchAsBefore(input, { ...init, headers });
    };
  });
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "/transcript many");
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript many");
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  await expect(reading(page)).toContainText("The conversation didn't load");

  await reading(page).getByRole("button", { name: "Retry", exact: true }).click();
  await expect(question(page, 45)).toBeInViewport();
  await expect(reading(page)).not.toContainText("The conversation didn't load");
});

test("once the conversation changed under it, scrolling up shows the latest page of the one Claude Code is on", async ({
  page,
}) => {
  const sessionId = await readLongConversation(page);
  await h.send(sessionId, "/clear");
  await h.send(sessionId, "a message in the new conversation");
  await expect(page.locator(".xterm-rows")).toContainText(
    "got: a message in the new conversation",
  );

  // The cursor names the old conversation, which the server answers `changed`.
  await scrollToTop(page);
  await expect(
    reading(page).getByText("Made-up reply to: a message in the new conversation"),
  ).toBeInViewport();
  await expect(question(page, 45)).toHaveCount(0);
});
