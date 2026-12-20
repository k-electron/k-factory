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

/** A fork's options in the open Idea sheet, its choice cards, in order (#896). */
function forkOptions(page: Page) {
  return page
    .getByRole("dialog")
    .getByRole("radiogroup", { name: "Pick the next step" })
    .getByRole("radio");
}

/** Expects the fork's options to be named `names`, in order. */
async function expectOptions(page: Page, names: string[]) {
  await expect(forkOptions(page)).toHaveCount(names.length);
  for (const [index, name] of names.entries())
    await expect(forkOptions(page).nth(index)).toHaveAccessibleName(name);
}

/** Picks the fork's option named `name` and takes it with the one Button, which then names it. */
async function takeFork(page: Page, name: string) {
  await forkOptions(page)
    .and(page.getByRole("radio", { name: new RegExp(`^${name}`) }))
    .click();
  await routeButtons(page).filter({ hasText: name }).click();
}

/** The sheet's Move to, whose list takes the Routes past the first two (ticket 254). */
const moveTo = (page: Page) =>
  page.getByRole("dialog").getByRole("combobox", { name: "Move to: moves the Idea" });

test("at Triage the sheet forks three ways: Ready for an agent, Ready for a human, Won't fix (#886, #896)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Triage" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Triage");
  await expectOptions(page, [
    "Ready for an agent → Implement",
    "Ready for a human → Grill",
    "Won't fix → Done",
  ]);
  await moveTo(page).click();
  await expect(page.getByRole("group", { name: "Routes from Triage" })).toHaveCount(0);
});

test("at Triage, Ready for a human goes to Grill on Grill's line and opens its Session (#886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Triage" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Triage");
  await takeFork(page, "Ready for a human");
  await expect(page).toHaveURL(/\/s\//);
  const { ideas, stages, flows, moves } = await h.state();
  expect(ideas[0]?.stageId).toBe(stages.find((s) => s.name === "Grill")?.id);
  expect(flows.find((f) => f.id === ideas[0]?.flowId)?.name).toBe("Grill");
  expect(moves.at(-1)?.routeName).toBe("Ready for a human");
});

test("at Diagnose the sheet forks: Fixed → Retro and Needs a bigger change → Grill (#886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Diagnose" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Diagnose");
  await expectOptions(page, ["Fixed → Retro", "Needs a bigger change → Grill"]);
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

test("at Grill the sheet forks four ways, picks none, and none leads Move to (#896)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Grill" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  await expectOptions(page, [
    "Move to Spec",
    "Needs a prototype → Prototype",
    "Too big: chart a map → Chart",
    "Small: build it now → Implement",
  ]);
  await expect(routeButtons(page)).toHaveText(["Pick a way"]);
  await moveTo(page).click();
  await expect(page.getByRole("group", { name: "Routes from Grill" })).toHaveCount(0);
});

test("small work goes to Implement on the Small line, and from there on to Retro (#100, #886)", async ({
  page,
}) => {
  const { workspaceId: wsId } = await seedIdea(h, { at: "Grill" });
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Grill");
  await takeFork(page, "Small: build it now");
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
  // Retro is optional (#892): its Route is outline, with its Optional line.
  const retro = routeButtons(page).first();
  await expect(retro).toHaveText("Move to Retro");
  await expect(retro).toHaveAttribute("data-variant", "outline");
  await expect(retro).toHaveAccessibleDescription(/^Optional: /);
});

test("from the Idea queue each Flow is offered, Grill first", async ({ page }) => {
  const { workspaceId: wsId } = await seedIdea(h);
  await page.goto(`${h.base}/w/${wsId}`);
  await openIdea(page, "Idea queue");
  await expect(routeButtons(page).first()).toHaveText("Start Grill");
});
