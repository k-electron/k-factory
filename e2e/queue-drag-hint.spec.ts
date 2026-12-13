import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

/**
 * Ticket 176, Storyboards 6, 7 and 9: the Idea queue says once that a chip can be held and
 * dragged, in the words for the pointer in hand, and says nothing while it holds no chip.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("the Idea queue says once that a chip drags, and nothing while it is empty", async ({
  page,
  isMobile,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await page.goto(`${h.base}/w/${ws.body.id}`);
  const queue = page.getByRole("region", { name: "Idea queue", exact: true });
  await expect(queue).toBeVisible();
  await expect(queue.getByText(/onto a Stop/)).toHaveCount(0);

  for (const title of ["Dark mode", "Faster sync"]) {
    await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title });
  }
  await expect(
    queue.getByRole("button", { name: "Faster sync", exact: true }),
  ).toBeVisible();
  const hint = queue.getByText(/onto a Stop/);
  // Once for the queue, not on each chip.
  await expect(hint).toHaveCount(1);
  await expect(hint).toHaveText(
    isMobile ? "Hold a chip, then drag it onto a Stop" : "Drag a chip onto a Stop",
  );
});
