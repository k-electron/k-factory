import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";

/**
 * #141: a Session's Reading view shows its Transcript, folded where it should be, and one tap
 * goes back to the same terminal.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });

/** Sends `lines` to the Session and opens its Reading view once the last has its reply. */
async function readAfter(page: Page, sessionId: string, ...lines: string[]) {
  for (const line of lines) await h.send(sessionId, line);
  await expect(page.locator(".xterm-rows")).toContainText(
    lines.at(-1)?.startsWith("/transcript") ? "wrote transcript" : "got:",
  );
  await view(page, "Reading").click();
  await expect(view(page, "Reading")).toBeChecked();
  await expect(reading(page)).toBeVisible();
}

test("the Reading view shows the conversation, with Markdown and links", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await readAfter(page, sessionId, "/transcript markdown");

  const text = reading(page);
  await expect(text.getByText("Show me the made-up plan.")).toBeVisible();
  await expect(text.getByRole("heading", { name: "Made-up plan" })).toBeVisible();
  await expect(text.getByRole("listitem")).toHaveText([
    "Tidy the made-up notes",
    "Read notes/plan.md again",
  ]);
  await expect(text.locator("pre code")).toHaveText("const answer = 42;");
  const link = text.getByRole("link", { name: "https://links.example.test/guide" });
  await expect(link).toHaveAttribute("target", "_blank");
  // A file path isn't a link, and HTML in the text stays text.
  await expect(text.getByRole("link")).toHaveCount(1);
  await expect(text.getByText("<b>not html</b> stays text")).toBeVisible();
});

test("thinking, tool calls and unknown entries are folded until opened", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await readAfter(page, sessionId, "/transcript basic", "/transcript tools");

  const text = reading(page);
  await expect(text.getByText("Checked the made-up project.")).toBeVisible();
  const bash = text.getByRole("button", { name: /^Bash git status/ });
  await expect(bash).toHaveAttribute("aria-expanded", "false");
  await expect(text.getByText("nothing to commit")).toBeHidden();
  await bash.click();
  await expect(bash).toHaveAttribute("aria-expanded", "true");
  await expect(text.getByText("nothing to commit")).toBeVisible();

  const thinking = text.getByRole("button", { name: /^Thinking/ });
  await expect(thinking).toHaveAttribute("aria-expanded", "false");
  await thinking.click();
  await expect(text.getByText("Made-up thinking.")).toBeVisible();

  const unknown = text.getByRole("button", { name: /^Unrecognised entry/ });
  await expect(unknown).toHaveCount(2);
  await expect(unknown.first()).toHaveAttribute("aria-expanded", "false");
  await unknown.first().click();
  await expect(text.getByText(/kf-unknown-entry/)).toBeVisible();
  // It is shown, not offered to copy (ticket 681).
  await expect(
    text
      .locator("pre", { hasText: "kf-unknown-entry" })
      .locator("..")
      .getByRole("button"),
  ).toHaveCount(0);
  const long = text.getByRole("button", { name: /^Bash cat made-up\.log/ });
  await long.click();
  await expect(text.getByText("Cut here: the result is longer.")).toBeVisible();
});

test("the terminal takes no keys while the Reading view shows, and comes back as it was", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  await readAfter(page, sessionId, "hello there");
  await expect(reading(page).getByText("Made-up reply to: hello there")).toBeVisible();

  await page.keyboard.type("stray");
  await pause(300);
  await view(page, "Terminal").click();
  await expect(reading(page)).toBeHidden();
  const terminal = page.locator(".xterm-rows");
  await expect(terminal).toContainText("got: hello there");
  await expect(terminal).not.toContainText("stray");

  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("typed after");
  await expect(terminal).toContainText("typed after");
  // One Claude Code all along.
  expect(h.launches()).toHaveLength(1);
});

test("a Session whose Claude Code reported no transcript asks for a restart", async ({
  page,
}) => {
  writeFileSync(join(h.root, "claude-log", "no-transcript-path"), "");
  await openGrillSession(h, page);
  await view(page, "Reading").click();
  await expect(reading(page)).toContainText(
    "Carry on this Session to read its conversation",
  );
});
