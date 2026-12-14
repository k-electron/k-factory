import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession } from "./session.ts";
import { TAP_TARGET, tapLength } from "./tap.ts";

/**
 * Ticket 178 (Storyboards 1 and 3): a Waiting or Bell chip on the board carries its Answer, which
 * opens its Session in one tap; on a phone in the Reading view, at the question. The rest of the
 * chip still opens the Idea's sheet.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** A Grill Session of "Dark mode", and the board it is on. */
async function onTheBoard(page: Page): Promise<string> {
  const sessionId = await openGrillSession(h, page);
  const { workspaces } = await h.state();
  await page.goto(`${h.base}/w/${workspaces[0]?.id}`);
  return sessionId;
}

const line = (page: Page) => page.getByRole("region", { name: "Grill" });
const chip = (page: Page) =>
  line(page).getByRole("button", { name: "Dark mode", exact: true });

/** Expects the Session's page in the Reading view, scrolled to its end, where the question is. */
async function expectAtTheQuestion(page: Page, sessionId: string) {
  await expect(page).toHaveURL(new RegExp(`/s/${sessionId}\\?view=reading$`));
  const reading = page.getByRole("region", { name: "Reading view" });
  await expect(reading).toBeVisible();
  await expect
    .poll(() =>
      reading.evaluate((element) => {
        const scroller =
          [element, ...element.querySelectorAll("*")].find(
            (each) => each.scrollHeight > each.clientHeight + 1,
          ) ?? element;
        return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      }),
    )
    .toBeLessThan(2);
}

test("a Waiting chip's Answer opens its Session in the Reading view, at the question", async ({
  page,
}) => {
  const sessionId = await onTheBoard(page);
  await expect(line(page).getByRole("button", { name: /^Answer/ })).toHaveCount(0);
  await h.send(sessionId, "/ask");
  await expect(chip(page)).toHaveAccessibleDescription(/Waiting for you/);
  const answer = line(page).getByRole("button", { name: "Answer Dark mode" });
  await expect(answer).toBeVisible();
  // The chip makes room for it: the whole Answer is on screen, beside the chip.
  await expect(answer).toBeInViewport({ ratio: 1 });
  const [chipBox, answerBox] = [
    await chip(page).boundingBox(),
    await answer.boundingBox(),
  ];
  expect((chipBox?.x ?? 0) + (chipBox?.width ?? 0)).toBeLessThanOrEqual(
    answerBox?.x ?? 0,
  );
  // The board's one default Button while it shows (Storyboard 1).
  await expect(answer).toHaveAttribute("data-variant", "default");
  const box = await answer.boundingBox();
  expect(tapLength(box?.height)).toBeGreaterThanOrEqual(TAP_TARGET);

  await answer.click();
  await expectAtTheQuestion(page, sessionId);
  await expect(page.getByText("Waiting for you").first()).toBeVisible();
});

test("a Bell chip's Open Session does the same", async ({ page }) => {
  const sessionId = await onTheBoard(page);
  // A bell is kept only once no terminal is attached, as the Session page's goes on leaving.
  await expect
    .poll(async () => {
      await h.send(sessionId, "/bell");
      return (await h.state()).sessions.find((each) => each.id === sessionId)?.attention;
    })
    .toBe("bell");
  await expect(chip(page)).toHaveAccessibleDescription(/Rang the bell/);
  await line(page).getByRole("button", { name: "Open Session Dark mode" }).click();
  await expectAtTheQuestion(page, sessionId);
});

test("the rest of the chip still opens the Idea's sheet", async ({ page }) => {
  const sessionId = await onTheBoard(page);
  await h.send(sessionId, "/ask");
  await expect(
    line(page).getByRole("button", { name: "Answer Dark mode" }),
  ).toBeVisible();
  await chip(page).click();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: "Dark mode" }),
  ).toBeVisible();
});
