import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

test("the History lists Moves and Session opens in order, and another Device sees a Move at once", async ({
  context,
  page,
}) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: "Dark mode" });
  const other = await context.newPage(); // a second Device
  await other.goto(`${h.base}/w/${ws.body.id}`);
  const grillHeading = other.locator("[data-stop]", { hasText: /^Grill/ });
  await expect(grillHeading).toContainText("0");

  const openIdea = async (column: string) => {
    await page.goto(`${h.base}/w/${ws.body.id}`);
    await page
      .getByRole("region", { name: column })
      .getByRole("button", { name: "Dark mode", exact: true })
      .click();
  };
  const moveTo = async (from: string, stage: string) => {
    await openIdea(from);
    await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
    await page.getByRole("option", { name: stage }).click();
    await expect(page).toHaveURL(/\/s\//); // the Move lands in the terminal
  };
  await moveTo("Idea queue", "Grill");
  await expect(grillHeading).toContainText("1");
  await moveTo("Grill", "Spec"); // carries on the running Session

  await openIdea("Spec");
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem")).toHaveText([
    /Idea queue\s*→\s*Grill/,
    /Session at Grill/,
    /Grill\s*→\s*Spec/,
    /Session at Spec, carried on · \w+/,
  ]);
  // Issue 380 (design language 4, Time): each row's time is relative within a day.
  for (const time of await history.locator("time").all())
    await expect(time).toHaveText(/^(?:just now|\d+ min ago)$/);
  // Each row is shadcn's own Item (principle 11), not a hand-built one.
  await expect(history.locator('[data-slot="item"][role="listitem"]')).toHaveCount(4);
  // One Session, opened at Grill and carried on at Spec: the latest, so its controls are on
  // its row at the top of the sheet, and History keeps the record (ticket 454).
  await expect(history.getByRole("button")).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Session", exact: true })
      .getByRole("button", { name: "Close Session" }),
  ).toBeVisible();
});
