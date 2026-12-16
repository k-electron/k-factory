import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { FAKE_VIEWPORT, KEYBOARD } from "./fakeKeyboard.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 144: the Compose field under the Reading view sends a message into the Session's own
 * Claude Code, and a draft left in it goes to the terminal's input, unsent, on a switch. Ticket
 * 428: sending a message that wraps gives the field's height back by a glide, moving nothing.
 */
let h: Harness;

test.beforeEach(async ({ context, page }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await page.addInitScript(FAKE_VIEWPORT);
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
const reading = (page: Page) => page.getByRole("region", { name: "Reading view" });
const compose = (page: Page) => page.getByRole("form", { name: "Compose field" });
const message = (page: Page) => compose(page).getByRole("textbox", { name: "Message" });
const send = (page: Page) => compose(page).getByRole("button", { name: "Send" });
const terminal = (page: Page) => page.locator(".xterm-rows");

/** The lines the stand-in Claude Code was sent, Enter by Enter. */
const sentLines = () => (h.launches()[0]?.input ?? "").split("\n").slice(0, -1);

/**
 * Opens a Grill Session with its input emptied (the Grill Prompt is sent away first), then its
 * Reading view.
 */
async function openReading(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "first");
  await expect(terminal(page)).toContainText("got: first");
  await view(page, "Reading").click();
  await expect(reading(page)).toBeVisible();
  return sessionId;
}

test("Send pastes the message into Claude Code and presses Enter, then the field clears", async ({
  page,
}) => {
  await openReading(page);
  await expect(compose(page)).toBeVisible();
  await message(page).fill("hello from the web");
  await send(page).click();

  await expect(message(page)).toHaveValue("");
  await eventually(() => expect(sentLines()).toEqual(["first", "hello from the web"]));
  expect(h.launches()[0]?.pastes.at(-1)).toBe("hello from the web");
  // It is the Owner's message in the conversation. Switching away and back reads the latest
  // page.
  await expect(terminal(page)).toContainText("got: hello from the web");
  await view(page, "Terminal").click();
  await view(page, "Reading").click();
  await expect(
    reading(page).getByText("Made-up reply to: hello from the web"),
  ).toBeVisible();
});

test("Enter in the field starts a new line and sends nothing", async ({ page }) => {
  await openReading(page);
  await message(page).click();
  await page.keyboard.type("one");
  await page.keyboard.press("Enter");
  await page.keyboard.type("two");
  await expect(message(page)).toHaveValue("one\ntwo");
  await pause(300);
  expect(sentLines()).toEqual(["first"]);

  await send(page).click();
  await expect(message(page)).toHaveValue("");
  await eventually(() => expect(h.launches()[0]?.pastes.at(-1)).toBe("one\ntwo"));
});

test("a failed send keeps the message and says why at Send", async ({ page }) => {
  await openReading(page);
  await page.route("**/api/sessions/*/messages", (route) => route.abort());
  await message(page).fill("keep me");
  await send(page).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(message(page)).toHaveValue("keep me");
  expect(sentLines()).toEqual(["first"]);
});

test("switching to the Terminal view carries the draft into Claude Code's input, unsent", async ({
  page,
}) => {
  await openReading(page);
  await message(page).fill("finish this\nin the terminal");
  await view(page, "Terminal").click();

  await expect(terminal(page)).toContainText("in the terminal");
  await pause(300);
  expect(sentLines()).toEqual(["first"]);
  expect(h.launches()[0]?.pastes.at(-1)).toBe("finish this\nin the terminal");

  await view(page, "Reading").click();
  await expect(message(page)).toHaveValue("");
  // The carried draft is in the terminal's input now, so it would join the next message.
  await expect(compose(page)).toContainText("joins this message");
  // One Claude Code all along.
  expect(h.launches()).toHaveLength(1);
});

test("a line typed in the terminal is noted under the field until a message is sent", async ({
  page,
}) => {
  await openReading(page);
  await expect(compose(page)).not.toContainText("joins this message");

  await view(page, "Terminal").click();
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("half typed");
  await expect(terminal(page)).toContainText("half typed");
  await view(page, "Reading").click();
  await expect(compose(page)).toContainText("joins this message");

  await message(page).fill(" and the rest");
  // The note goes as the message does, and moves nothing as it goes (design language 1.6,
  // rule 3).
  const shift = await shiftDuring(page, async () => {
    await send(page).click();
    await expect(compose(page)).not.toContainText("joins this message");
  });
  expect(shift).toBeLessThan(0.001);
  await eventually(() =>
    expect(sentLines()).toEqual(["first", "half typed and the rest"]),
  );
});

test("questions asked in plain text at the end of a turn leave Send on, and a multi-line answer goes as one message", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  // A Grill asks its questions in its reply and ends the turn: no dialog, so the Session is
  // not Waiting (ADR 0020) and the Compose field answers them.
  await h.send(sessionId, "/grill-questions");
  await expect(reading(page).getByText("Which made-up colour first?")).toBeVisible();
  await pause(300);
  const attention = (await h.state()).sessions.find((s) => s.id === sessionId)?.attention;
  expect(attention).not.toBe("waiting");
  await expect(compose(page)).not.toContainText(
    "Answer Claude Code in the terminal first.",
  );

  await message(page).click();
  await page.keyboard.type("1. Blue");
  await page.keyboard.press("Enter");
  await page.keyboard.type("2. On Friday");
  await expect(send(page)).toBeEnabled();
  await send(page).click();

  await expect(message(page)).toHaveValue("");
  await eventually(() =>
    expect(h.launches()[0]?.pastes.at(-1)).toBe("1. Blue\n2. On Friday"),
  );
  // One Enter after the paste: the answer is one message, its line break kept.
  await expect(terminal(page)).toContainText("got: 1. Blue");
  await expect(terminal(page)).toContainText("2. On Friday");
  await expect(terminal(page)).not.toContainText("got: 2. On Friday");
});

test("a draft outlives a reload", async ({ page }) => {
  await openReading(page);
  await message(page).fill("not lost");
  await page.reload();
  await view(page, "Reading").click();
  await expect(message(page)).toHaveValue("not lost");
});

test("a draft is cleared from the Device once its Session is gone, wherever the page is", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  await message(page).fill("about to go");
  const kept = () =>
    page.evaluate(() => localStorage.getItem("k-factory.compose-drafts"));
  await expect.poll(kept).toContain("about to go");

  await page.goto(h.base);
  const session = (await h.state()).sessions.find((s) => s.id === sessionId);
  await h.api("DELETE", `/api/ideas/${session?.ideaId}`);
  await expect.poll(kept).toBeNull();
});

test("an Exited Session's Compose field is off", async ({ page }) => {
  const sessionId = await openReading(page);
  await h.send(sessionId, "/exit");
  await expect(page.getByText("Claude Code has exited")).toBeVisible();
  await expect(message(page)).toBeDisabled();
  await expect(send(page)).toBeDisabled();
});

test("with the keyboard up the page fits above it, with the field in view", async ({
  page,
}) => {
  await openReading(page);
  await message(page).focus();
  const height = await page.evaluate<number>("window.innerHeight");
  await page.evaluate(
    `window.__viewport({ height: ${height - KEYBOARD}, offsetTop: 0 })`,
  );
  // The page lays out for the keyboard a render after the resize, so wait for it (issue 720).
  const bottom = async () => {
    const box = await compose(page).boundingBox();
    return box ? box.y + box.height : Number.POSITIVE_INFINITY;
  };
  await expect.poll(bottom).toBeLessThanOrEqual(height - KEYBOARD + 1);
  await expect(reading(page)).toBeVisible();
});

test("sending a message that wraps gives the field's height back without moving the page", async ({
  page,
}) => {
  await openReading(page);
  const redirect =
    "Stream the rows first, then add the header row once the export has started writing";
  await message(page).fill(redirect);
  // Two lines: the field has grown a line.
  const oneLine = 61;
  await expect
    .poll(async () => (await compose(page).boundingBox())?.height)
    .toBeGreaterThan(oneLine + 10);

  const shift = await shiftDuring(page, () => send(page).tap());

  await expect(message(page)).toHaveValue("");
  await eventually(() => expect(sentLines()).toEqual(["first", redirect]));
  expect(shift, "Send moves nothing on the page").toBeLessThan(0.001);
  expect(outsideTheRule(await recorded(page))).toEqual([]);
  // The field is back to one line once its glide is done.
  await expect
    .poll(async () => (await compose(page).boundingBox())?.height)
    .toBeLessThanOrEqual(oneLine);
});
