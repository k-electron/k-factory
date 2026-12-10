import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openGrillSession } from "../e2e/session.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chapter, installOverlay, spotlight, tap } from "./lib.ts";

/** #141: a Session read as a page, with its tools folded, and the terminal one tap away. */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await installOverlay(page);
});

test.afterEach(async () => {
  await h.close();
});

const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });

test("Reading view", async ({ page }) => {
  const sessionId = await openGrillSession(h, page);
  for (const line of ["/transcript markdown", "/transcript tools"]) {
    await h.send(sessionId, line);
  }
  await expect(page.locator(".xterm-rows")).toContainText("wrote transcript tools");

  await chapter(page, "The Terminal view", "Claude Code's own TUI, as before");
  await spotlight(view(page, "Reading"), "One tap to read it as a page");
  await tap(view(page, "Reading"));
  const text = page.getByRole("region", { name: "Reading view" });
  await expect(text).toBeVisible();

  await chapter(
    page,
    "The Reading view",
    "Markdown, lists, code and links, at the latest turn",
  );
  await text.getByRole("heading", { name: "Made-up plan" }).scrollIntoViewIfNeeded();
  await spotlight(
    text.getByRole("heading", { name: "Made-up plan" }),
    "Claude's reply as a page",
  );

  await chapter(page, "Folded", "Tools, thinking and unknown entries open on a tap");
  const bash = text.getByRole("button", { name: /^Bash git status/ });
  await bash.scrollIntoViewIfNeeded();
  await tap(bash);
  await spotlight(text.getByText("nothing to commit"), "The tool's result");
  const unknown = text.getByRole("button", { name: /^Unrecognised entry/ }).first();
  await unknown.scrollIntoViewIfNeeded();
  await spotlight(unknown, "Kept, but folded");

  await chapter(page, "Back to the terminal", "The same Session, nothing sent");
  await tap(view(page, "Terminal"));
  await expect(text).toBeHidden();
  await spotlight(page.locator(".xterm-rows"), "Just as it was");
});
