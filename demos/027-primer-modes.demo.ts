import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #123: Primer's colours and Geist, in the phone's light or dark mode, followed live. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

test("Primer colours in light and dark", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  for (const title of ["Dark mode", "Faster sync", "Fix the login bug"]) {
    await h.api("POST", `/api/workspaces/${ws}/ideas`, { title });
  }
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  const idea = (await h.state()).ideas.find((i) => i.title === "Faster sync");
  await h.api("POST", `/api/ideas/${idea?.id}/moves`, { to: grill?.id });

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(h.base);
  await chapter(page, "Primer, in light", "The phone is in light mode");
  const card = page.getByRole("button", { name: "alpha", exact: true });
  await expect(card).toBeVisible();
  await spotlight(card, "GitHub's Primer colours, in Geist");
  await card.click();
  await spotlight(page.getByRole("main"), "The board in light");

  await chapter(page, "The phone switches to dark", "At sunset, with the page open");
  await page.emulateMedia({ colorScheme: "dark" });
  await spotlight(page.getByRole("main"), "The page follows at once");
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await spotlight(page.getByRole("dialog"), "An Idea's Sheet in Primer dark");
  await page.keyboard.press("Escape");

  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await spotlight(page.getByRole("dialog"), "And back in light");
});
