import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

/**
 * Ticket 480 (#183, design language 2.2 and 3.4; Storyboard 2's Loading row): what is slow shows
 * it after a second and not before. The Reading view's first page is a Skeleton of turns, as its
 * layout is known; a busy Host action's button is off at once and shows a Spinner beside its
 * words, which stay so nothing moves.
 */

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Holds every request to `path` until the returned function lets them go. */
async function hold(page: Page, matches: (url: URL, method: string) => boolean) {
  let release = () => {};
  const released = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    if (!matches(new URL(request.url()), request.method())) return route.fallback();
    await released;
    await route.fallback();
  });
  return release;
}

test("the Reading view's slow first page shows a Skeleton of turns after a second", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const release = await hold(
    page,
    (url) => url.pathname.endsWith("/transcript") && !url.searchParams.has("since"),
  );
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Reading" })
    .click();
  const reading = page.getByRole("region", { name: "Reading view" });
  await expect(reading).toBeVisible();
  const skeleton = reading.locator('[data-slot="skeleton"]');

  await pause(300);
  await expect(skeleton.first()).toBeHidden();
  await expect(skeleton.first()).toBeVisible({ timeout: 3000 });
  expect(await skeleton.count()).toBeGreaterThanOrEqual(3);
  await expect(reading.locator('[data-slot="spinner"]')).toHaveCount(0);

  release();
  await expect(skeleton).toHaveCount(0);
  expect(sessionId).not.toBe("");
});

test("a busy button shows a Spinner after a second and not before, its words kept", async ({
  page,
}) => {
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
  await page.goto(`${h.base}/w/${ws.body.id}/i/${idea.body.id}`);
  await untilSheetRests(page);
  await page
    .getByRole("dialog", { name: "Dark mode" })
    .getByRole("button", { name: "Delete Idea" })
    .click();
  const confirm = page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete", exact: true });
  // Measured once the confirmation has risen into place, not while it opens.
  await page
    .getByRole("alertdialog")
    .evaluate((element) =>
      Promise.all(
        element.getAnimations({ subtree: true }).map((animation) => animation.finished),
      ),
    );
  const release = await hold(
    page,
    (url, method) => method === "DELETE" && url.pathname.includes("/api/ideas/"),
  );
  const before = await confirm.boundingBox();
  const words = confirm.getByText("Delete", { exact: true });
  const wordsBefore = await words.boundingBox();

  await confirm.click();
  await expect(confirm).toBeDisabled();
  await expect(confirm).toHaveAttribute("aria-busy", "true");
  const spinner = confirm.locator('[data-slot="spinner"]');
  await pause(300);
  await expect(spinner).toHaveCount(0);
  await expect(spinner).toBeVisible({ timeout: 3000 });
  await expect(spinner).toHaveAttribute("aria-hidden", "true");
  expect(await confirm.boundingBox()).toEqual(before);
  expect(await words.boundingBox()).toEqual(wordsBefore);

  release();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});
