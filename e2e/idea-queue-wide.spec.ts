import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { outsideTheRule, recorded, recordMotion, shiftDuring } from "./motion.ts";

/**
 * Ticket 361 (Storyboard 10, step 2's wide-screen branch): from 1024 px the Idea queue is one
 * block spanning the board above the Metro lines, its chips in rows, and the Add field under
 * them at least 20rem wide, so `Drop an Idea…` and a typical title show whole.
 */
let h: Harness;

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "the wide board");
  await recordMotion(context);
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h?.close();
});

const title = (index: number) => `Idea ${String(index).padStart(2, "0")}`;

/** A Workspace with `count` Ideas queued, `Idea 01` first, and its board open. */
async function queueOf(page: Page, count: number): Promise<void> {
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  for (let index = 1; index <= count; index++)
    await h.api("POST", `/api/workspaces/${ws.body.id}/ideas`, { title: title(index) });
  await page.goto(`${h.base}/w/${ws.body.id}`);
}

const queueOn = (page: Page) =>
  page.getByRole("region", { name: "Idea queue", exact: true });
const chipsIn = (queue: Locator) => queue.getByRole("button", { name: /^Idea \d\d$/ });

async function box(locator: Locator) {
  const drawn = await locator.boundingBox();
  if (!drawn) throw new Error("not drawn");
  return drawn;
}

test("at 1280 px the queue spans the board above the Metro lines, and the field shows its words whole", async ({
  page,
}) => {
  await queueOf(page, 3);
  const queue = queueOn(page);
  await expect(chipsIn(queue)).toHaveCount(3);
  // A new Workspace's Flows are all empty, folded under one row: open it to see the lines.
  await page.getByRole("button", { name: /^Empty Flows/ }).click();
  const line = page.getByRole("region", { name: /line$/ }).first();
  const [queueBox, lineBox] = [await box(queue), await box(line)];
  expect(queueBox.width).toBeGreaterThan(lineBox.width * 0.9);
  expect(queueBox.y + queueBox.height).toBeLessThanOrEqual(lineBox.y);

  const field = queue.getByRole("textbox", { name: "New Idea" });
  const rem = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  expect((await box(field)).width).toBeGreaterThanOrEqual(20 * rem);
  // The placeholder, and a typical title, fit the field's text box.
  const fits = (text: string) =>
    field.evaluate((input: HTMLInputElement, words) => {
      const style = getComputedStyle(input);
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("no canvas");
      context.font = style.font;
      const room =
        input.clientWidth -
        Number.parseFloat(style.paddingLeft) -
        Number.parseFloat(style.paddingRight);
      return context.measureText(words).width <= room;
    }, text);
  expect(await fits("Drop an Idea…")).toBe(true);
  expect(await fits("Stream the export instead of building it in memory")).toBe(true);

  // The chips sit in rows: the three share the first.
  const tops = await chipsIn(queue).evaluateAll((chips) =>
    chips.map((chip) => Math.round(chip.getBoundingClientRect().top)),
  );
  expect(new Set(tops).size).toBe(1);
});

test("an Idea added at 1280 px lands in the queue's first row, fading in, and nothing shifts", async ({
  page,
}) => {
  await queueOf(page, 3);
  const queue = queueOn(page);
  await expect(chipsIn(queue)).toHaveCount(3);
  await page.waitForTimeout(900);
  const field = queue.getByRole("textbox", { name: "New Idea" });
  await field.fill("Idea 04");
  const before = (await recorded(page)).length;
  const shift = await shiftDuring(page, async () => {
    await queue.getByRole("button", { name: "Add Idea" }).click();
    await expect(chipsIn(queue)).toHaveCount(4);
  });
  expect(shift).toBeLessThan(0.001);
  await expect(field).toHaveValue("");
  const first = await box(chipsIn(queue).first());
  const added = await box(queue.getByRole("button", { name: "Idea 04", exact: true }));
  expect(added.y).toBeCloseTo(first.y, 0);
  const moved = (await recorded(page)).slice(before);
  expect(outsideTheRule(moved)).toEqual([]);
  expect(
    moved.some((each) => each.on === "Idea 04" && each.properties.includes("opacity")),
  ).toBe(true);
});
