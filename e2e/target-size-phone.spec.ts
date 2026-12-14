/**
 * Ticket 175: on a touch screen every control the Owner taps is a 44 px target (design language
 * §1.4), Dense 32 px only for a second control inside a row that is itself a target, and nothing
 * under 24 px. Measured on each step's screens: Home, the board, an Idea's sheet with its
 * History and Tickets, a Session's page, and Settings.
 */
import { resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { openGrillSession, untilBoardRests } from "./session.ts";
import { untilSheetRests } from "./sheet.ts";

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async () => {
  await h.close();
});

const TARGET = 44;
const DENSE = 32;
const MINIMUM = 24;

/**
 * Every control in `scope` the Owner can tap now that is smaller than it should be: under 44 px
 * tall, or under 24 px wide, or, for a Dense control (`data-dense`, a second control inside a row
 * that is itself a target), under 32 px. The terminal's own field is left out: xterm.js keeps it
 * a pixel wide. A radio or checkbox is measured by its label, where it has one, and a control
 * stretched over its card by the card.
 */
async function undersized(scope: Locator): Promise<string[]> {
  return scope.evaluate(
    (root, [target, dense, minimum]) => {
      const controls = root.querySelectorAll<HTMLElement>(
        "button, a[href], input:not([type=hidden]), textarea, [role=combobox], [role=switch], [role=tab], [role=radio], [role=checkbox]",
      );
      const found: string[] = [];
      for (const control of controls) {
        if (control.closest("[inert], [aria-hidden=true], .xterm")) continue;
        if ((control as HTMLButtonElement).disabled && control.tagName !== "BUTTON")
          continue;
        // A radio or checkbox inside its label is tapped anywhere on the label.
        const hit = control.matches(
          "[role=radio], [role=checkbox], input[type=radio], input[type=checkbox]",
        )
          ? (control.closest("label") ?? control)
          : control;
        // A control stretched over its card by an absolute ::after (ButtonCard) is tapped
        // anywhere on the card.
        const after = getComputedStyle(control, "::after");
        const stretched =
          after.position === "absolute" &&
          after.content !== "none" &&
          after.inset === "0px";
        const box = (
          stretched ? ((control.offsetParent as HTMLElement | null) ?? hit) : hit
        ).getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const style = getComputedStyle(control);
        if (style.visibility === "hidden" || style.opacity === "0") continue;
        // A visually hidden control (a Radix Select's native select, a skip link) isn't tapped.
        if (box.width <= 1 || box.height <= 1) continue;
        const floor = control.closest("[data-dense]") ? dense : target;
        if (box.height + 0.5 < floor || box.width + 0.5 < minimum) {
          const name = (
            control.getAttribute("aria-label") ??
            control.textContent ??
            control.getAttribute("placeholder") ??
            ""
          )
            .trim()
            .replace(/\s+/g, " ")
            .slice(0, 40);
          found.push(
            `${control.tagName.toLowerCase()} "${name}" ${Math.round(box.width)}x${Math.round(box.height)}`,
          );
        }
      }
      return found;
    },
    [TARGET, DENSE, MINIMUM] as const,
  );
}

const whole = (page: Page) => page.locator("body");

async function workspaceWithIdea(): Promise<string> {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: "Dark mode" });
  return ws;
}

test("Home's controls are touch targets", async ({ page }) => {
  await page.goto(h.base);
  await expect(page.getByRole("button", { name: "New Workspace" })).toBeVisible();
  expect(await undersized(whole(page))).toEqual([]);

  await workspaceWithIdea();
  await page.reload();
  await expect(page.getByRole("button", { name: "alpha" })).toBeVisible();
  expect(await undersized(whole(page))).toEqual([]);
});

test("the board's controls are touch targets: the add form, the chips and the Flow tabs", async ({
  page,
}) => {
  const ws = await workspaceWithIdea();
  await page.goto(`${h.base}/w/${ws}`);
  await expect(
    page.getByRole("button", { name: "Dark mode", exact: true }),
  ).toBeVisible();
  await untilBoardRests(page);
  expect(await undersized(whole(page))).toEqual([]);
});

test("Add Idea sits under the Idea queue, in the thumb's reach", async ({ page }) => {
  const ws = await workspaceWithIdea();
  await h.api("POST", `/api/workspaces/${ws}/ideas`, { title: "Offline cache" });
  await page.goto(`${h.base}/w/${ws}`);
  const chips = [
    page.getByRole("button", { name: "Dark mode", exact: true }),
    page.getByRole("button", { name: "Offline cache", exact: true }),
  ];
  for (const chip of chips) await expect(chip).toBeVisible();
  await untilBoardRests(page);
  const add = await page.getByRole("button", { name: "Add Idea" }).boundingBox();
  const field = await page.getByRole("textbox", { name: "New Idea" }).boundingBox();
  for (const chip of chips) {
    const box = await chip.boundingBox();
    expect(add?.y).toBeGreaterThanOrEqual((box?.y ?? 0) + (box?.height ?? 0));
    expect(field?.y).toBeGreaterThanOrEqual((box?.y ?? 0) + (box?.height ?? 0));
  }
});

test("an Idea's sheet is all touch targets: Close, its actions, its History and its Tickets", async ({
  page,
}) => {
  const sessionId = await openGrillSession(h, page);
  expect(sessionId).not.toBe("");
  const ws = (await h.state()).workspaces[0]?.id;
  await eventually(async () => expect((await h.state()).ideas[0]?.issue).toBe("#41"));
  const done = addIssue(h.project, {
    title: "Write colour tokens",
    labels: [],
    state: "closed",
  });
  const open = addIssue(h.project, { title: "Add a theme switch", labels: [] });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [done, open];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  await untilSheetRests(page);
  await expect(sheet.getByText("Add a theme switch")).toBeVisible();
  await expect(sheet.getByRole("region", { name: "History" })).toBeVisible();
  expect(await undersized(sheet)).toEqual([]);
});

test("a Session's page is all touch targets", async ({ page }) => {
  await openGrillSession(h, page);
  expect(await undersized(whole(page))).toEqual([]);
});

test("Settings' controls are touch targets", async ({ page }) => {
  await page.goto(`${h.base}/settings`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await undersized(whole(page))).toEqual([]);
});
