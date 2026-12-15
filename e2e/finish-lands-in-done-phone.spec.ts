import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly, THROUGH_CDP } from "./engines.ts";
import { openGrillSession } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";
import { touchDrag } from "./touch.ts";

/**
 * Ticket 366 (Storyboard 9, steps 3 and 4): finishing an Idea closes its sheet, and its chip
 * lands in the Done fold, which opens and stays open on this Device. The question asked while a
 * Session runs names what each Button does, and a Done Idea's sheet offers Move back.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const darkMode = async () => (await h.state()).ideas.find((i) => i.title === "Dark mode");
const doneChip = (page: Page) =>
  page
    .getByRole("region", { name: "Done", exact: true })
    .getByRole("button", { name: "Dark mode", exact: true });

/** "Dark mode" at Grill, its Session `exited` (none running) or still running, on the board. */
async function atGrill(page: Page, { running }: { running: boolean }) {
  const sessionId = await openGrillSession(h, page);
  if (!running) {
    await h.send(sessionId, "/exit");
    await eventually(async () =>
      expect((await h.state()).sessions[0]?.ending?.kind).toBe("exited"),
    );
  }
  const workspaceId = (await h.state()).workspaces[0]?.id;
  await page.goto(`${h.base}/w/${workspaceId}`);
  return { sessionId, workspaceId };
}

async function openSheet(page: Page) {
  await page
    .getByRole("region", { name: "Grill", exact: true })
    .getByRole("button", { name: "Dark mode", exact: true })
    .click();
  await untilSheetRests(page);
  return page.getByRole("dialog");
}

async function pickDone(page: Page) {
  await page.getByRole("combobox", { name: "Move to: moves the Idea" }).click();
  await page.getByRole("option", { name: "Done" }).click();
}

test("Finish with no Session running closes the sheet, and the chip shows in the opened Done fold, kept on reload", async ({
  page,
}) => {
  await atGrill(page, { running: false });
  await openSheet(page);
  await pickDone(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(doneChip(page)).toBeVisible();
  expect((await darkMode())?.doneAt).toEqual(expect.any(Number));
  await page.reload();
  await expect(doneChip(page)).toBeVisible();
});

test("with a Session running, the question says what each Button does, and each does it", async ({
  page,
}) => {
  const { sessionId } = await atGrill(page, { running: true });
  await openSheet(page);
  await pickDone(page);
  const question = page.getByRole("alertdialog", { name: "Finish Dark mode?" });
  await expect(question).toContainText(
    "Its Session at Grill is still running. Leave it running, or stop it as the Idea finishes?",
  );
  await expect(question.getByRole("button")).toHaveText([
    "Keep it at Grill",
    "Finish and close Sessions",
    "Finish",
  ]);
  await question.getByRole("button", { name: "Keep it at Grill" }).click();
  await expect(question).toBeHidden();
  expect((await darkMode())?.doneAt).toBeNull();

  await pickDone(page);
  await question.getByRole("button", { name: "Finish and close Sessions" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(doneChip(page)).toBeVisible();
  await expect
    .poll(async () => (await h.state()).sessions.find((s) => s.id === sessionId)?.state)
    .toBe("stopped");
});

test(
  "a chip dropped on Done lands in the opened Done fold",
  chromiumOnly(THROUGH_CDP),
  async ({ page, isMobile }) => {
    test.skip(!isMobile, "by touch on a phone");
    await atGrill(page, { running: false });
    const line = page.getByRole("tabpanel");
    await touchDrag(
      page,
      line.getByRole("button", { name: "Dark mode", exact: true }),
      line.getByRole("region", { name: "Done", exact: true }).locator("[data-stop]"),
      600,
    );
    await expect.poll(async () => (await darkMode())?.doneAt).toEqual(expect.any(Number));
    await expect(doneChip(page)).toBeVisible();
  },
);

test("a Done Idea's sheet offers Move back to its last Stage, its one default, which returns it", async ({
  page,
}) => {
  await atGrill(page, { running: false });
  await openSheet(page);
  await pickDone(page);
  await doneChip(page).click();
  const sheet = page.getByRole("dialog");
  await untilSheetRests(page);
  const back = sheet.getByRole("button", { name: "Move back to Grill" });
  await expect(back).toHaveAttribute("data-variant", "default");
  await expect(
    sheet.locator('[data-slot="button"][data-variant="default"]:visible'),
  ).toHaveCount(1);
  await back.click();
  await expect.poll(async () => (await darkMode())?.doneAt).toBeNull();
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  expect((await darkMode())?.stageId).toBe(grill?.id);
});
