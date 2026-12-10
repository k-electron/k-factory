import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight } from "./lib.ts";

/** #97: drag an Idea chip with the keyboard, with each step read aloud. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

const chip = (page: Page) => page.getByRole("button", { name: "Dark mode", exact: true });
const liveRegion = (page: Page) => page.locator("[id^=DndLiveRegion]");

const stop = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true }).first();

/** Presses `key`, then rings `ringed` with what the live region now reads aloud. */
async function press(page: Page, key: string, heard: string, ringed: string) {
  await page.keyboard.press(key);
  await expect(liveRegion(page)).toContainText(heard);
  // The keyboard sensor listens for the next key on a timer of its own.
  await page.evaluate(() => new Promise((done) => setTimeout(done, 0)));
  const said = (await liveRegion(page).textContent()) ?? "";
  await spotlight(
    stop(page, ringed),
    `${key === " " ? "Space" : key}, read aloud: "${said}"`,
  );
}

test("Drag Ideas with the keyboard", async ({ page }) => {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    { title: "Dark mode" },
  );
  const review = (await h.state()).stages.find((s) => s.name === "Review");
  await h.api("POST", `/api/ideas/${idea.body.id}/moves`, { to: review?.id });
  await page.goto(`${h.base}/w/${ws.body.id}`);

  await chapter(page, "Drag with the keyboard", "Space, the arrow keys, Space");
  await chip(page).focus();
  await spotlight(chip(page), "Focus the chip: Space picks it up, Enter still opens it");
  await press(page, "Space", "Picked up Dark mode", "Review");
  await press(
    page,
    "ArrowUp",
    "Dark mode over Build: Changes requested, to Build.",
    "Build",
  );
  await press(page, "ArrowDown", "Dark mode over Retro: Merged, to Retro.", "Retro");
  await page.keyboard.press("Space");
  await expect(liveRegion(page)).toContainText("Dark mode: Merged, to Retro.");
  await spotlight(stop(page, "Retro"), "Space drops it: Merged, to Retro");
  await chapter(page, "Escape puts it back", "Nothing is recorded");
  await chip(page).focus();
  await press(page, "Space", "Picked up Dark mode", "Retro");
  await press(page, "ArrowUp", "over Review", "Review");
  await page.keyboard.press("Escape");
  await expect(liveRegion(page)).toContainText("Dark mode put back. Nothing moved.");
  await spotlight(chip(page), "Escape: back where it was, nothing recorded");
});
