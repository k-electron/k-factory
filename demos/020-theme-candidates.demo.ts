import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/**
 * PROTOTYPE (#78): the four theme candidates from the research (#77), light and dark, on the
 * real board, an Idea's sheet and a terminal, against today's look.
 */
let h: Harness;
const SHOTS = "/tmp/proto-shots";

test.beforeEach(async ({ context, page }) => {
  mkdirSync(SHOTS, { recursive: true });
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

async function ideaAt(wsId: string, title: string, stageName?: string) {
  const idea = await h.api<{ id: string }>("POST", `/api/workspaces/${wsId}/ideas`, {
    title,
  });
  const stage = (await h.state()).stages.find((s) => s.name === stageName);
  if (!stage) return undefined;
  const moved = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${idea.body.id}/moves`,
    {
      to: stage.id,
    },
  );
  return moved.body.sessionId;
}

const bar = (page: Page) => page.getByRole("navigation", { name: "Theme prototype" });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${SHOTS}/${name}.png` });

/** Shows the board, then the Idea's sheet opening and closing, then the light variant. */
async function board(page: Page, key: string) {
  await page.waitForTimeout(900);
  await shot(page, `${key}-dark-board`);
  await tap(page.getByRole("button", { name: "Search", exact: true }));
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(900);
  await shot(page, `${key}-dark-sheet`);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(500);
  if (key === "today") return;
  await tap(bar(page).getByRole("button", { name: "Light" }));
  await page.waitForTimeout(900);
  await shot(page, `${key}-light-board`);
  await tap(page.getByRole("button", { name: "Search", exact: true }));
  await page.waitForTimeout(900);
  await shot(page, `${key}-light-sheet`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  await tap(bar(page).getByRole("button", { name: "Dark" }));
}

test("Four theme candidates on the real screens", async ({ page }) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await ideaAt(ws, "Plugin system", "Chart");
  await ideaAt(ws, "Dark mode", "Review");
  const session = await ideaAt(ws, "Search", "Grill");
  await ideaAt(ws, "Crash on save");
  await page.goto(`${h.base}/w/${ws}?scheme=today-dark`);

  await chapter(page, "Today", "Dark only, untinted greys, the browser's own font");
  await spotlight(bar(page), "Prototype bar: flip themes, and light or dark");
  await board(page, "today");

  const names = ["A. Primer", "B. Catppuccin", "C. Rosé Pine", "D. Flexoki"];
  const keys = ["primer", "catppuccin", "rose-pine", "flexoki"];
  const notes = [
    "GitHub's colours, Mona Sans; quick, plain motion",
    "Soft pastels, Inter; the most motion",
    "Muted and calm, Geist; fades more than slides",
    "Warm paper and ink, IBM Plex; almost still",
  ];
  for (const [i, key] of keys.entries()) {
    await chapter(page, names[i] ?? key, notes[i] ?? "");
    await tap(bar(page).getByRole("button", { name: "Next theme" }));
    await board(page, key);
  }

  await chapter(page, "In the terminal", "Each theme brings its own 16 colours and font");
  await page.goto(`${h.base}/s/${session}?scheme=today-dark`);
  const rows = page.locator(".xterm-rows");
  await expect(rows).toContainText("/grill-with-docs");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+U");
  await page.keyboard.type("/sample");
  await page.keyboard.press("Enter");
  await expect(rows).toContainText("Welcome to Claude Code");
  await page.waitForTimeout(1200);
  await shot(page, "today-dark-terminal");
  await spotlight(rows, "Today: xterm.js's own colours; borders from a fallback font");
  for (const key of keys) {
    await tap(bar(page).getByRole("button", { name: "Next theme" }));
    await page.waitForTimeout(1500);
    await shot(page, `${key}-dark-terminal`);
    await tap(bar(page).getByRole("button", { name: "Light" }));
    await page.waitForTimeout(1500);
    await shot(page, `${key}-light-terminal`);
    await tap(bar(page).getByRole("button", { name: "Dark" }));
  }
  await chapter(page, "Your pick", "A, B, C or D, light, dark or both");
});
