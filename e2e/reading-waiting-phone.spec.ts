import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, pause, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";
import { openGrillSession } from "./session.ts";

/**
 * Ticket 145: while the Session is Waiting, the Chat view says Claude Code is asking
 * something in the terminal and offers "Answer in TUI". It never switches by itself.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordMotion(context);
});

test.afterEach(async () => {
  await h.close();
});

const view = (page: Page, name: "Chat" | "TUI") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
const reading = (page: Page) => page.getByRole("region", { name: "Chat view" });
const notice = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Claude Code is asking something" });
const answer = (page: Page) =>
  notice(page).getByRole("button", { name: "Answer in TUI" });
const message = (page: Page) =>
  page
    .getByRole("form", { name: "Compose field" })
    .getByRole("textbox", { name: "Message" });
const send = (page: Page) =>
  page.getByRole("form", { name: "Compose field" }).getByRole("button", { name: "Send" });
const answerFirst = (page: Page) =>
  page
    .getByRole("form", { name: "Compose field" })
    .getByText("Answer Claude Code in the TUI first.");
const terminal = (page: Page) => page.locator(".xterm-rows");

/** Opens a Grill Session with one turn in its conversation, then its Chat view. */
async function openReading(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  await h.send(sessionId, "first");
  await expect(terminal(page)).toContainText("got: first");
  await view(page, "Chat").click();
  await expect(reading(page).getByText("Made-up reply to: first")).toBeVisible();
  return sessionId;
}

const attentionOf = (sessionId: string) => async () =>
  (await h.state()).sessions.find((session) => session.id === sessionId)?.attention;

test("the notice shows while the Session is Waiting, over the conversation, and goes when it ends", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  await expect(notice(page)).toHaveCount(0);
  const turn = reading(page).locator("[data-turn]").first();
  const before = await turn.boundingBox();

  await h.send(sessionId, "/ask");
  await expect.poll(attentionOf(sessionId)).toBe("waiting");
  await expect(notice(page)).toBeVisible();
  await expect(answer(page)).toBeVisible();
  // It lies over the top of the conversation and pushes nothing down (design language 3.2).
  // Only where the turn starts counts: "/ask" now lands below as a turn of its own (ticket
  // 143), which gives this one its bottom border.
  expect((await turn.boundingBox())?.y).toBe(before?.y);
  // A page notice is a flat Alert band: no shadow, which is for what floats (design language
  // 1.5 and 3.10).
  expect(await notice(page).evaluate((alert) => getComputedStyle(alert).boxShadow)).toBe(
    "none",
  );
  // It never switches by itself.
  await pause(500);
  await expect(view(page, "Chat")).toBeChecked();
  await expect(reading(page)).toBeVisible();

  // Claude Code carries on: Waiting ends, and so does the notice.
  await h.send(sessionId, "next");
  await expect.poll(attentionOf(sessionId)).toBeNull();
  await expect(notice(page)).toHaveCount(0);
  await expect(view(page, "Chat")).toBeChecked();
});

test("Answer in TUI shows the question in the TUI view, and a key there answers it", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  await h.send(sessionId, "/ask");
  await expect(notice(page)).toBeVisible();

  await answer(page).click();
  await expect(view(page, "TUI")).toBeChecked();
  await expect(reading(page)).toHaveCount(0);
  await expect(terminal(page)).toContainText("Do you want to proceed?");

  await page.locator(".xterm-helper-textarea").press("n");
  await expect.poll(attentionOf(sessionId)).toBeNull();
  await view(page, "Chat").click();
  await expect(reading(page)).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test("a draft stays in the Compose field when the Owner goes to answer, so it can't answer the question", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  await message(page).fill("half a thought");
  await h.send(sessionId, "/ask");
  await expect(notice(page)).toBeVisible();
  const pastes = h.launches()[0]?.pastes.length;

  await answer(page).click();
  await expect(view(page, "TUI")).toBeChecked();
  await pause(500);
  expect(h.launches()[0]?.pastes.length).toBe(pastes);

  // The toggle does the same while Waiting.
  await view(page, "Chat").click();
  await expect(message(page)).toHaveValue("half a thought");
  await view(page, "TUI").click();
  await pause(500);
  expect(h.launches()[0]?.pastes.length).toBe(pastes);
  await view(page, "Chat").click();
  await expect(message(page)).toHaveValue("half a thought");
});

test("Send is off while Waiting, so a message can't answer the dialog, and comes back after", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  await message(page).fill("half a thought");
  await expect(send(page)).toBeEnabled();
  await expect(answerFirst(page)).toHaveCount(0);

  await h.send(sessionId, "/ask");
  await expect(notice(page)).toBeVisible();
  await expect(send(page)).toBeDisabled();
  await expect(answerFirst(page)).toBeVisible();
  // Answer in TUI is the one default Button while Waiting (design language 3.4).
  await expect(answer(page)).toHaveAttribute("data-variant", "default");
  await expect(send(page)).not.toHaveAttribute("data-variant", "default");
  // The draft stays, and can still be changed.
  await expect(message(page)).toHaveValue("half a thought");
  await message(page).fill("a whole thought");

  await h.send(sessionId, "next");
  await expect.poll(attentionOf(sessionId)).toBeNull();
  await expect(send(page)).toBeEnabled();
  await expect(send(page)).toHaveAttribute("data-variant", "default");
  await expect(answerFirst(page)).toHaveCount(0);
  await expect(message(page)).toHaveValue("a whole thought");
});

/** The notice's own animations, recorded since the page loaded. */
const noticeMotion = async (page: Page) =>
  (await recorded(page)).filter((motion) => motion.on === "alert");

test("the notice slides in and fades out, shifting nothing", async ({ page }) => {
  const sessionId = await openReading(page);
  const shift = await shiftDuring(page, async () => {
    await h.send(sessionId, "/ask");
    await expect(notice(page)).toBeVisible();
  });
  expect(shift).toBeLessThan(0.001);
  await h.send(sessionId, "next");
  await expect(notice(page)).toHaveCount(0);

  const moved = await noticeMotion(page);
  expect(outsideTheRule(moved)).toEqual([]);
  expect(moved.map(({ properties, durationMs }) => ({ properties, durationMs }))).toEqual(
    [
      { properties: expect.arrayContaining(["opacity", "transform"]), durationMs: 300 },
      { properties: ["opacity"], durationMs: 200 },
    ],
  );
});

test("under reduced motion the notice only fades, in and out", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sessionId = await openReading(page);
  await h.send(sessionId, "/ask");
  await expect(notice(page)).toBeVisible();
  await h.send(sessionId, "next");
  await expect(notice(page)).toHaveCount(0);

  const moved = await noticeMotion(page);
  expect(moved).toHaveLength(2);
  for (const { properties, durationMs } of moved) {
    expect(properties).toEqual(["opacity"]);
    expect(durationMs).toBeGreaterThan(0);
  }
});

test("the floating view switch moves below the Waiting notice, never over it, and back up when it goes (ticket 814)", async ({
  page,
}) => {
  const sessionId = await openReading(page);
  const pill = page.getByRole("radiogroup", { name: "View" });
  const alone = await pill.boundingBox();
  if (!alone) throw new Error("no switch");

  await h.send(sessionId, "/ask");
  await expect(notice(page)).toBeVisible();
  await expect
    .poll(async () => {
      const box = await pill.boundingBox();
      const over = await notice(page).boundingBox();
      return box && over ? box.y - (over.y + over.height) : -1;
    })
    .toBeGreaterThanOrEqual(0);

  await h.send(sessionId, "next");
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(async () => (await pill.boundingBox())?.y).toBe(alone.y);
});
