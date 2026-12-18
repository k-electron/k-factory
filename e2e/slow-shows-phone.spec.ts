import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { openGrillSession, pickInMoveTo, untilGrillPromptShows } from "./session.ts";
import { openIdeaSheet, seedIdea, untilSheetRests } from "./sheet.ts";

/**
 * Ticket 480 (#183, design language 2.2 and 3.4; Storyboard 2's Loading row): what is slow shows
 * it after a second and not before. The Chat view's first page is a Skeleton of turns, as its
 * layout is known; a busy Host action's button is off at once and shows a Spinner beside its
 * words, which stay so nothing moves. Ticket 840: a button with a leading icon spins in that
 * icon's place, and a picker that acts spins in its chevron's.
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

test("the Chat view's slow first page shows a Skeleton of turns after a second", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  const release = await hold(
    page,
    (url) => url.pathname.endsWith("/transcript") && !url.searchParams.has("since"),
  );
  await page
    .getByRole("radiogroup", { name: "View" })
    .getByRole("radio", { name: "Chat" })
    .click();
  const reading = page.getByRole("region", { name: "Chat view" });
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

test("a busy button with a leading icon spins in that icon's place, its width kept", async ({
  page,
}) => {
  const { workspaceId, ideaId } = await seedIdea(h, { at: "Grill" });
  let session = "";
  await expect
    .poll(async () => {
      session = (await h.state()).sessions.find((s) => s.ideaId === ideaId)?.id ?? "";
      return session;
    })
    .not.toBe("");
  await untilGrillPromptShows(h, session);
  await h.send(session, "/exit");
  await expect
    .poll(async () => (await h.state()).sessions.find((s) => s.id === session)?.state)
    .toBe("exited");
  const sheet = await openIdeaSheet(page, h, workspaceId, "Dark mode");
  const carryOn = sheet.getByRole("button", { name: "Carry on" });
  const icon = carryOn.locator("svg.lucide-rotate-ccw");
  const before = await carryOn.boundingBox();
  const iconBefore = await icon.boundingBox();
  const release = await hold(
    page,
    (url, method) => method === "POST" && url.pathname.endsWith("/carry-on"),
  );

  await carryOn.click();
  await expect(carryOn).toBeDisabled();
  await expect(carryOn).toHaveAttribute("aria-busy", "true");
  const spinner = carryOn.locator('[data-slot="spinner"]');
  await pause(300);
  await expect(spinner).toHaveCount(0);
  await expect(spinner).toBeVisible({ timeout: 3000 });
  await expect(icon).toHaveCSS("opacity", "0");
  // It turns, so its box grows as it does: its centre is the icon's.
  const centre = (box: { x: number; y: number; width: number; height: number } | null) =>
    box && {
      x: Math.round(box.x + box.width / 2),
      y: Math.round(box.y + box.height / 2),
    };
  expect(centre(await spinner.boundingBox())).toEqual(centre(iconBefore));
  expect(await carryOn.boundingBox()).toEqual(before);

  release();
  await expect(page).toHaveURL(/\/s\//);
});

test("a picker whose pick acts spins in its chevron's place while the pick is on its way", async ({
  page,
}) => {
  const { workspaceId } = await seedIdea(h);
  await openIdeaSheet(page, h, workspaceId, "Dark mode");
  const release = await hold(
    page,
    (url, method) => method === "POST" && url.pathname.endsWith("/moves"),
  );
  await pickInMoveTo(page, "Grill");
  const trigger = page.getByRole("combobox", { name: "Move to: moves the Idea" });
  await expect(trigger).toBeDisabled();
  await expect(trigger).toHaveAttribute("aria-busy", "true");
  const spinner = trigger.locator('[data-slot="spinner"]');
  await pause(300);
  await expect(spinner).toHaveCount(0);
  await expect(spinner).toBeVisible({ timeout: 3000 });

  release();
  await expect(page).toHaveURL(/\/s\//);
});
