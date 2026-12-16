import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { eventually, type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { longestBlockDuring } from "./motion.ts";
import { untilSheetRests } from "./sheet.ts";
import {
  oneTransition,
  recordViewTransitions,
  type Seen,
  transitions,
} from "./view-transitions.ts";

/**
 * Ticket 468 (design language 1.6 rule 5, ADR 0033, Storyboards 8 and 12): when an Idea's sheet
 * shows another thing in its place, a Child Idea's sheet or Recover, its content slides as a view
 * change inside the sheet. The sheet stays put; the outgoing content slides out at `close` and
 * the incoming in at `open`, forward one way and Back the other, the header's title shared.
 */
let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
  await recordViewTransitions(context);
});

test.afterEach(async () => {
  await h.close();
});

const popup = (page: Page) => page.locator('[data-slot="drawer-popup"]');

/** A Workspace with "Search", whose Issue has a decision under it: "Which index?". */
async function parentWithChild(): Promise<string> {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const { body } = await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
    title: "Search",
  });
  await eventually(async () =>
    expect((await h.state()).ideas.find((idea) => idea.id === body.id)?.issue).toBe(
      "#41",
    ),
  );
  const index = addIssue(h.project, {
    title: "Which index?",
    labels: ["wayfinder:grilling"],
  });
  editIssue(h.project, 41, (parent) => {
    parent.subIssues = [index];
  });
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  await h.api("POST", `/api/workspaces/${ws}/sync`);
  return ws;
}

async function openSheet(page: Page, ws: string, title: string) {
  await page.goto(`${h.base}/w/${ws}`);
  await page.getByRole("button", { name: title, exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: title })).toBeVisible();
  await untilSheetRests(page);
  return sheet;
}

/** The sideways shift, in px, of a transform such as `translate(48px, 0px)`; 0 for none. */
const shiftOf = (transform: unknown): number => {
  const match = /translate(?:X)?\((-?[\d.]+)px/.exec(String(transform));
  return match ? Number(match[1]) : 0;
};

/** The pane's outgoing and incoming pictures in a view change inside the sheet. */
function pane(seen: Seen) {
  const of = (pseudo: string) => seen.animations?.find((each) => each.pseudo === pseudo);
  return {
    out: of("::view-transition-old(sheet-pane)"),
    in: of("::view-transition-new(sheet-pane)"),
  };
}

/**
 * Expects `seen` to be a view change inside the sheet going `way`: only the sheet's content and
 * its title captured, never the page, the content sliding out at `close` and in at `open`.
 */
function expectSlide(seen: Seen, way: "forward" | "back") {
  expect(seen.move).toBeNull();
  expect(seen.sheetMove).toBe(way);
  expect(seen.old).not.toContain("root");
  expect(seen.old).toContain("sheet-pane");
  expect(seen.new).toContain("sheet-pane");
  const { out, in: incoming } = pane(seen);
  expect(out?.duration).toBe(200);
  expect(incoming?.duration).toBe(300);
  const sign = way === "forward" ? 1 : -1;
  expect(Math.sign(shiftOf(out?.frames.at(-1)?.transform))).toBe(-sign);
  expect(Math.sign(shiftOf(incoming?.frames[0]?.transform))).toBe(sign);
  expect(String(incoming?.frames[0]?.opacity)).toBe("0");
}

test("opening a child from its parent's sheet slides the content forward while the sheet stays put; Back slides it the other way", async ({
  page,
}) => {
  const ws = await parentWithChild();
  const sheet = await openSheet(page, ws, "Search");
  const edge = await popup(page).boundingBox();

  const forward = await oneTransition(page, async () => {
    await sheet.getByRole("button", { name: /^Which index\?/ }).click();
    await expect(sheet.getByRole("heading", { name: "Which index?" })).toBeVisible();
  });
  expectSlide(forward, "forward");
  // The header's title is the shared element, carried rather than slid.
  expect(forward.old).toContain("sheet-title");
  expect(forward.new).toContain("sheet-title");
  expect(await popup(page).boundingBox()).toEqual(edge);

  const back = await oneTransition(page, async () => {
    await page.goBack();
    await expect(sheet.getByRole("heading", { name: "Search" })).toBeVisible();
  });
  expectSlide(back, "back");
  expect(await popup(page).boundingBox()).toEqual(edge);
});

test("Back taken while the forward slide still runs slides the whole content back, its Close held still (issue 640)", async ({
  page,
}) => {
  const ws = await parentWithChild();
  const sheet = await openSheet(page, ws, "Search");
  const before = (await transitions(page)).length;

  await sheet.getByRole("button", { name: /^Which index\?/ }).click();
  await expect(sheet.getByRole("heading", { name: "Which index?" })).toBeVisible();
  // At once, as WebKit can still be ending the forward slide when Back starts: the forward
  // slide's end must not take the names off what the Back slide captures.
  await page.goBack();
  await expect(sheet.getByRole("heading", { name: "Search" })).toBeVisible();

  await expect.poll(async () => (await transitions(page)).length).toBe(before + 2);
  const back = (await transitions(page))[before + 1] as Seen;
  expect(back.sheetMove).toBe("back");
  expect(back.old).toEqual(expect.arrayContaining(["sheet-pane", "sheet-close"]));
  expect(back.new).toEqual(expect.arrayContaining(["sheet-pane", "sheet-close"]));
});

test("the child's sections slide in with its content, rather than rising again", async ({
  page,
}) => {
  const ws = await parentWithChild();
  const sheet = await openSheet(page, ws, "Search");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const w = window as unknown as { __rose: number };
    w.__rose = 0;
    addEventListener("animationstart", (event) => {
      if (event.animationName === "decor-rise") w.__rose += 1;
    });
  });
  await sheet.getByRole("button", { name: /^Which index\?/ }).click();
  await expect(sheet.getByRole("heading", { name: "Which index?" })).toBeVisible();
  await page.waitForTimeout(1200);
  expect(await page.evaluate("window.__rose")).toBe(0);
});

test("Recover slides in forward, and its arrow slides the details back", async ({
  page,
}) => {
  const ws = (
    await h.api<{ id: string }>("POST", "/api/workspaces", { folder: h.project })
  ).body.id;
  const idea = (
    await h.api<{ id: string }>("POST", `/api/workspaces/${ws}/ideas`, {
      title: "Dark mode",
    })
  ).body.id;
  // Recover shows once the Idea has had a Session (ticket 257).
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");
  await h.api("POST", `/api/ideas/${idea}/moves`, { to: grill?.id });
  const sheet = await openSheet(page, ws, "Dark mode");
  const edge = await popup(page).boundingBox();

  const into = await oneTransition(page, async () => {
    await sheet.getByRole("button", { name: "Recover" }).click();
    await expect(sheet.getByRole("heading", { name: "Recover" })).toBeVisible();
  });
  expectSlide(into, "forward");

  const out = await oneTransition(page, async () => {
    await page.getByRole("button", { name: "Back to the Idea" }).click();
    await expect(sheet.getByRole("heading", { name: "Dark mode" })).toBeVisible();
  });
  expectSlide(out, "back");
  expect(await popup(page).boundingBox()).toEqual(edge);
});

test("under reduced motion the content cross-fades at close instead", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ws = await parentWithChild();
  const sheet = await openSheet(page, ws, "Search");
  const seen = await oneTransition(page, async () => {
    await sheet.getByRole("button", { name: /^Which index\?/ }).click();
    await expect(sheet.getByRole("heading", { name: "Which index?" })).toBeVisible();
  });
  const images = (seen.animations ?? []).filter((each) =>
    /^::view-transition-(old|new)/.test(each.pseudo),
  );
  expect(images.map((each) => each.pseudo)).toContain(
    "::view-transition-new(sheet-pane)",
  );
  for (const image of images) {
    expect(image.duration, image.pseudo).toBe(200);
    const properties = new Set(
      image.frames.flatMap((frame) =>
        Object.keys(frame).filter(
          (key) => !["offset", "easing", "composite", "computedOffset"].includes(key),
        ),
      ),
    );
    expect([...properties], image.pseudo).toEqual(["opacity"]);
  }
});

test("no frame blocks for more than 100 ms while the content slides", async ({
  page,
}) => {
  const ws = await parentWithChild();
  const sheet = await openSheet(page, ws, "Search");
  const longest = await longestBlockDuring(page, async () => {
    await sheet.getByRole("button", { name: /^Which index\?/ }).click();
    await expect(sheet.getByRole("heading", { name: "Which index?" })).toBeVisible();
  });
  expect(longest).toBeLessThan(100);
});
