/** An Idea offers its Stage's Routes (#63), on phone and desktop. */
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { answerFinish } from "./session.ts";
import { seedIdea, untilSheetRests } from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

/** Opens "Dark mode" at `place` and waits for its sheet to rest, so a Route tap lands (#425). */
async function openIdea(page: Page, place: string) {
  await page
    .getByRole("region", { name: place })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  await untilSheetRests(page);
}

/**
 * Plays the busy runner of #425 on the next sheet to open: a late frame holds its entrance still
 * part-way up for a while, so a Route reads as resting where it is; at a press the entrance runs
 * on, and the release lands where the Route was. Call it before the tap that opens the sheet.
 */
async function lateFrameAtOpen(page: Page) {
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const sheet = document.querySelector('[role="dialog"]');
      if (!sheet) return;
      observer.disconnect();
      const entrance = sheet.getAnimations({ subtree: true }).filter(
        (each) =>
          // A foot fade runs on the scroll, not the clock (#858), so it is no entrance.
          each.timeline === document.timeline &&
          each.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY,
      );
      const slide = entrance.find(
        (each) => (each.effect as KeyframeEffect | null)?.target === sheet,
      );
      if (!slide) return;
      const heldAt = 0.7 * Number(slide.effect?.getComputedTiming().duration);
      for (const each of entrance) {
        each.currentTime = heldAt;
        each.pause();
      }
      const frameLands = setTimeout(() => {
        for (const each of entrance) each.play();
      }, 2000);
      document.addEventListener(
        "pointerdown",
        () => {
          clearTimeout(frameLands);
          for (const each of entrance) each.finish();
        },
        { capture: true, once: true },
      );
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

/** The Route buttons in the open Idea sheet, in order. */
function routeButtons(page: Page) {
  return page
    .getByRole("dialog")
    .getByRole("group", { name: "Routes" })
    .getByRole("button");
}

/** The sheet's Move to, whose list takes the Routes past the first two (ticket 254). */
const moveTo = (page: Page) =>
  page.getByRole("dialog").getByRole("combobox", { name: "Move to: moves the Idea" });

test("at Triage the sheet offers Ready for an agent and Ready for a human, and Move to leads with Won't fix (#886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Triage" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Triage");
  await expect(routeButtons(page)).toHaveText([
    "Ready for an agent → Implement",
    "Ready for a human → Grill",
  ]);
  await moveTo(page).click();
  await expect(
    page.getByRole("group", { name: "Routes from Triage" }).getByRole("option"),
  ).toHaveText([/^Won't fix → Done/]);
});

test("at Triage, Ready for a human goes to Grill on Grill's line and opens its Session (#886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Triage" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Triage");
  await routeButtons(page).filter({ hasText: "Ready for a human" }).click();
  await expect(page).toHaveURL(/\/s\//);
  const { ideas, stages, flows, moves } = await h.state();
  expect(ideas[0]?.stageId).toBe(stages.find((s) => s.name === "Grill")?.id);
  expect(flows.find((f) => f.id === ideas[0]?.flowId)?.name).toBe("Grill");
  expect(moves.at(-1)?.routeName).toBe("Ready for a human");
});

test("at Diagnose the sheet offers Fixed → Retro and Needs a bigger change → Grill (#886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Diagnose" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Diagnose");
  await expect(routeButtons(page)).toHaveText([
    "Fixed → Retro",
    "Needs a bigger change → Grill",
  ]);
});

test("at Research the sheet offers Answered → Grill, then Finish, and Answered goes to Grill on Grill's line (#893)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Research" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Research");
  await expect(routeButtons(page)).toHaveText(["Answered → Grill", "Finish"]);
  await routeButtons(page).filter({ hasText: "Answered" }).click();
  await expect(page).toHaveURL(/\/s\//);
  const { ideas, stages, flows, moves } = await h.state();
  expect(ideas[0]?.stageId).toBe(stages.find((s) => s.name === "Grill")?.id);
  expect(flows.find((f) => f.id === ideas[0]?.flowId)?.name).toBe("Grill");
  expect(moves.at(-1)?.routeName).toBe("Answered");
});

test("Finish takes the Idea to Done", async ({ page }) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Retro" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Retro");
  await routeButtons(page).filter({ hasText: "Finish" }).click();
  await answerFinish(page); // its Session still runs, so Finish asks first (#84)
  // The Finish closes the sheet, the chip in the opened Done fold (ticket 366).
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
  await expect.poll(async () => (await h.state()).ideas[0]?.doneAt).not.toBeNull();
});

test("Finish still asks when a busy runner draws the sheet's entrance late (#425)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Retro" });
  await page.goto(`${h.base}/w/${wsId}`);
  await lateFrameAtOpen(page);
  await openIdea(page, "Retro");
  await routeButtons(page).filter({ hasText: "Finish" }).click();
  await answerFinish(page);
  // The Finish closes the sheet, the chip in the opened Done fold (ticket 366).
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
  await expect.poll(async () => (await h.state()).ideas[0]?.doneAt).not.toBeNull();
});

test("at Grill the sheet offers the next Stage and a detour, and the other detours lead Move to", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Grill" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  await expect(routeButtons(page)).toHaveText([
    "Move to Spec",
    "Needs a prototype → Prototype",
  ]);
  await moveTo(page).click();
  await expect(
    page.getByRole("group", { name: "Routes from Grill" }).getByRole("option"),
  ).toHaveText([/^Too big: chart a map → Chart/, /^Small: build it now → Implement/]);
});

test("small work goes to Implement on the Small line, and from there on to Retro (#100, #886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Grill" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  await moveTo(page).click();
  await page.getByRole("option", { name: /^Small: build it now/ }).click();
  await expect(page).toHaveURL(/\/s\//);
  const at = await h.state();
  const idea = at.ideas[0];
  expect(idea?.stageId).toBe(at.stages.find((s) => s.name === "Implement")?.id);
  expect(at.flows.find((f) => f.id === idea?.flowId)?.name).toBe("Small");
  // A fresh agent, with /implement typed in and not sent.
  await expect(page.locator(".xterm-rows")).toContainText("/implement");
  await expect(page.locator(".xterm-rows")).not.toContainText("/implement-spec");

  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Implement");
  await expect(routeButtons(page).first()).toHaveText("Move to Retro");
});

test("from the Idea queue each Flow is offered, Grill first", async ({ page }) => {
  const { workspaceId: wsId } = await seedIdea(h);
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Idea queue");
  await expect(routeButtons(page).first()).toHaveText("Start Grill");
});
