import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { gitEnv } from "../src/server/git-env.ts";
import { addIssue, editIssue } from "../test/fixtures/fake-repo.ts";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";
import { chromiumOnly } from "./engines.ts";
import { showFlow } from "./flows.ts";
import { folderShown, pickFolder } from "./folders.ts";
import { hostNotice } from "./host.ts";

/**
 * Ticket 296 (ADR 0049): the docs' screenshots, made from seeded placeholder data and checked
 * as visual baselines, so a UI change that alters a pictured screen fails here until
 * `pnpm docs:screenshots` makes its pictures again in the same PR. Each scene's picture is
 * `docs/screenshots/<scene>-<appearance>.png` (playwright.config.ts). Phone only: mobile web is
 * the primary target (PRINCIPLES.md 9). Never take a docs screenshot from the Host or a real
 * Workspace.
 */
test.skip(
  process.platform !== "linux",
  "Docs screenshots are compared on Linux only, where the baselines are made: fonts render differently elsewhere",
);

type Appearance = "light" | "dark";

/** What the seed made, for a scene to open. */
interface Seed {
  alpha: string;
  beta: string;
  /** Ideas by title. */
  ideas: Record<string, string>;
  /** The Waiting Idea's Session. */
  waiting: string;
}

interface Scene {
  /** The picture's name: `docs/screenshots/<name>-<appearance>.png`. */
  name: string;
  appearances: Appearance[];
  /** How many pixels may differ, where a scene needs more than TOLERANCE's. */
  maxDiffPixels?: number;
  /** Opens the page and waits until what the picture shows is there. */
  open(page: Page, seed: Seed): Promise<void>;
}

/** Every docs screenshot. A new one is a line here, then `pnpm docs:screenshots`. */
const SCENES: Scene[] = [
  {
    name: "board",
    appearances: ["light", "dark"],
    async open(page, seed) {
      await page.goto(`${h.base}/w/${seed.alpha}`);
      await page.getByRole("tab", { name: /^Grill/ }).click();
      // The tap's focus ring isn't part of the picture.
      await blur(page);
      await expect(
        page
          .getByRole("region", { name: "Grill" })
          .getByRole("button", { name: "Share sheet", exact: true }),
      ).toHaveAccessibleDescription(/Waiting for you/);
    },
  },
  {
    name: "home",
    appearances: ["light"],
    async open(page) {
      await page.goto(h.base);
      await expect(page.getByText("beta", { exact: true })).toBeVisible();
    },
  },
  {
    name: "new-workspace",
    appearances: ["light"],
    async open(page) {
      await page.goto(h.base);
      await page
        .getByRole("button", { name: /Workspace$/ })
        .first()
        .click();
      const dialog = page.getByRole("dialog");
      // Tapped once it has finished opening, since it grows into place.
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((each) => each.finished)),
      );
      // It opens beside the newest Workspace, in projects.
      await expect(folderShown(dialog)).toHaveText("projects");
      await pickFolder(dialog, "gamma");
      await expect(dialog.getByRole("button", { name: "Create “gamma”" })).toBeEnabled();
      await blur(page);
    },
  },
  {
    name: "idea-start",
    appearances: ["light"],
    async open(page, seed) {
      await page.goto(`${h.base}/w/${seed.alpha}`);
      await page.getByRole("button", { name: "Offline drafts", exact: true }).click();
      await expect(
        page.getByRole("dialog").getByRole("button", { name: /^Start Grill/ }),
      ).toBeVisible();
      await blur(page);
    },
  },
  {
    name: "reading-waiting",
    appearances: ["light", "dark"],
    async open(page, seed) {
      await page.goto(`${h.base}/s/${seed.waiting}`);
      await view(page, "Reading").click();
      await expect(
        page.getByRole("button", { name: "Answer in terminal" }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Reading view" })
          .getByText("Where should Share sheet live?"),
      ).toBeVisible();
      await blur(page);
    },
  },
  {
    name: "terminal",
    appearances: ["light"],
    // The terminal places each character on the cell width it measures, which differs by a
    // fraction of a pixel between machines, so its letters' edges differ by a few hundred
    // pixels (617 on GitHub CI). A changed line or key row differs by thousands.
    maxDiffPixels: 1500,
    async open(page, seed) {
      // A Session opened by a Move: its Stage's Prompt typed in and left unsent. Build's Prompt
      // is short enough that no line reaches the terminal's edge: where a long line wraps hangs
      // on the font's measured width, which differs by a column between machines.
      const session = await h.api<{ sessionId: string }>(
        "POST",
        `/api/ideas/${seed.ideas["Export to CSV"]}/sessions`,
        { policy: "fresh" },
      );
      await page.goto(`${h.base}/s/${session.body.sessionId}`);
      await view(page, "Terminal").click();
      await expect(page.locator(".xterm-rows")).toContainText("Idea: Export to CSV");
      await blur(page);
    },
  },
  {
    name: "idea-sheet",
    appearances: ["light", "dark"],
    async open(page, seed) {
      await addTickets(seed);
      await openSheet(page, seed, "Grill", "Export to CSV");
      await expect(page.getByRole("dialog")).toContainText("1 of 3 done");
      await blur(page);
    },
  },
  {
    name: "children",
    appearances: ["light"],
    async open(page, seed) {
      await addChildren(seed);
      await page.goto(`${h.base}/w/${seed.alpha}`);
      await page.getByRole("tab", { name: /^Wayfinder/ }).click();
      await expect(
        page.getByRole("button", { name: "Onboarding tour", exact: true }),
      ).toContainText("1 of 3 children done");
      await blur(page);
    },
  },
  {
    name: "routes",
    appearances: ["light"],
    async open(page, seed) {
      // Straight from the Idea queue, so the picture shows one Session row in History.
      await moveTo(seed.ideas["Keyboard shortcuts"], "Review", "Grill");
      await openSheet(page, seed, "Grill", "Keyboard shortcuts");
      await expect(
        page.getByRole("dialog").getByRole("button", { name: /^Changes requested/ }),
      ).toBeVisible();
      await blur(page);
    },
  },
  {
    name: "add-idea",
    appearances: ["light"],
    async open(page, seed) {
      await page.goto(`${h.base}/w/${seed.alpha}`);
      await page.getByRole("tab", { name: /^Grill/ }).click();
      await page.getByPlaceholder("Drop an Idea…").fill("Price alerts");
    },
  },
  {
    name: "capture",
    appearances: ["light"],
    async open(page) {
      // From Home (ticket 432): one Idea added, the next being typed.
      await page.goto(h.base);
      await page.getByRole("button", { name: "Add Idea", exact: true }).click();
      const capture = page.getByRole("dialog", { name: "Add an Idea" });
      const field = capture.getByRole("textbox", { name: "New Idea" });
      await field.fill("Price alerts");
      await field.press("Enter");
      await expect(capture.getByRole("status")).toHaveText(/^Added to /);
      await field.fill("Stream the export");
    },
  },
  {
    name: "recover",
    appearances: ["light"],
    async open(page, seed) {
      // Closed, as Recover is for work whose Session can't Carry on, in a checkout with work
      // not yet committed, for Save to a branch.
      await h.api("DELETE", `/api/sessions/${seed.waiting}`);
      checkoutWithAChange();
      await openSheet(page, seed, "Grill", "Share sheet");
      await page
        .getByRole("dialog", { name: "Share sheet" })
        .getByRole("button", { name: "Recover" })
        .click();
      const sheet = page.getByRole("dialog", { name: "Recover" });
      await expect(
        sheet.getByRole("region", { name: "Conversations" }).getByRole("listitem"),
      ).toHaveCount(1);
      await expect(
        sheet
          .getByRole("region", { name: "Unsaved work" })
          .getByRole("button", { name: "Save to a branch" }),
      ).toBeVisible();
      await blur(page);
    },
  },
  {
    name: "host-lost",
    appearances: ["light"],
    async open(page, seed) {
      await page.goto(`${h.base}/w/${seed.alpha}`);
      await page.getByRole("tab", { name: /^Grill/ }).click();
      await blur(page);
      await h.down();
      // A read that goes out while the Host is down is refused, as it would be without the
      // placeholder Home in the way: the page learns the Host is gone, and nothing throws.
      expect(
        await page.evaluate(() =>
          fetch("/api/state").then(
            () => "answered",
            () => "refused",
          ),
        ),
      ).toBe("refused");
      await expect(hostNotice(page)).toContainText("Last read just now");
    },
  },
  {
    name: "settings",
    appearances: ["light"],
    async open(page) {
      await page.goto(`${h.base}/settings?tab=pipeline`);
      await expect(
        page.getByRole("list", { name: "Stages" }).getByRole("listitem").first(),
      ).toContainText("Grill");
    },
  },
  {
    name: "settings-k-factory",
    appearances: ["light"],
    async open(page) {
      // The Version names the commit the Host runs, which every commit changes; the picture
      // shows a fixed one, so it stays the same from commit to commit.
      await page.route("**/api/version", (route) =>
        route.fulfill({
          json: {
            running: {
              commit: "1a2b3c4",
              committedAt: CLOCK.getTime() - 3 * 60 * 60 * 1000,
              subject: "Merge pull request: Settings opens in two tabs",
            },
            lastUpdate: {
              at: CLOCK.getTime() - 40 * 60 * 1000,
              outcome: "up-to-date",
              from: "1a2b3c4",
            },
            updating: null,
            // An Installed Host, the one the guide is for, has an update to start (ticket 390).
            canUpdate: true,
          },
        }),
      );
      await page.goto(`${h.base}/settings?tab=k-factory`);
      await expect(page.getByText(/^1a2b3c4/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Show the design language" }),
      ).toBeVisible();
    },
  },
  {
    name: "stage-editor",
    appearances: ["light"],
    async open(page) {
      await page.goto(`${h.base}/settings?tab=pipeline`);
      await page.getByRole("link", { name: /^Spec/ }).click();
      const editor = page.getByRole("dialog", { name: "Spec" });
      await expect(editor.getByLabel("Return Prompt")).toBeVisible();
      // The sheet's slide in is over before the picture.
      await expect.poll(() => editor.evaluate((el) => el.getAnimations().length)).toBe(0);
      await blur(page);
    },
  },
];

/**
 * Opens the sheet of the Idea titled `title`, on its Flow's tab of the alpha board, and checks
 * that nothing in it is wider than the phone, so no picture shows a sheet cut off at its edge.
 */
async function openSheet(page: Page, seed: Seed, flow: string, title: string) {
  await page.goto(`${h.base}/w/${seed.alpha}`);
  await showFlow(page, flow);
  await page.getByRole("button", { name: title, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: title });
  await expect(sheet).toBeVisible();
  expect(
    await sheet.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(0);
}

/** Makes the alpha Workspace's folder a git checkout with one commit and one change not committed. */
function checkoutWithAChange() {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: h.project, env: gitEnv() });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Owner");
  git("config", "user.email", "owner@example.invalid");
  // The stand-in GitHub keeps its Issues in the folder.
  writeFileSync(join(h.project, ".gitignore"), ".fake-github.json*\n");
  writeFileSync(join(h.project, "share.md"), "# Share sheet\n");
  git("add", ".");
  git("commit", "-q", "-m", "Start");
  writeFileSync(join(h.project, "share.md"), "# Share sheet\n\nOn each Idea's sheet.\n");
}

/** Moves Idea `id` to the Stage named `stage`, on the Flow named `flow`, as a drag would. */
async function moveTo(id: string | undefined, stage: string, flow: string) {
  const { stages, flows } = await h.state();
  await h.api("POST", `/api/ideas/${id}/moves`, {
    to: stages.find((each) => each.name === stage)?.id,
    flowId: flows.find((each) => each.name === flow)?.id,
  });
  // Until GitHub has the Move, the sheet says "Not synced yet", which no picture should show.
  await expect
    .poll(async () => (await h.state()).ideas.find((each) => each.id === id)?.unsynced)
    .toBe(false);
}

/** The number of the Issue of the Idea titled `title`. */
async function issueOf(title: string): Promise<number> {
  const idea = (await h.state()).ideas.find((each) => each.title === title);
  return Number(idea?.issue?.slice(1));
}

/** Reads GitHub twice, as the Workspace's sync does: once for the Issues, once for their links. */
async function sync(seed: Seed) {
  await h.api("POST", `/api/workspaces/${seed.alpha}/sync`);
  await h.api("POST", `/api/workspaces/${seed.alpha}/sync`);
}

/** Three made-up Tickets on Export to CSV's Issue: one closed, one open, one blocked by it. */
async function addTickets(seed: Seed) {
  const done = addIssue(h.project, {
    title: "Write the header row",
    labels: [],
    state: "closed",
  });
  const open = addIssue(h.project, { title: "Stream large exports", labels: [] });
  const blocked = addIssue(h.project, {
    title: "Add the Export button",
    labels: [],
    blockedBy: [open],
  });
  editIssue(h.project, await issueOf("Export to CSV"), (issue) => {
    issue.subIssues = [done, open, blocked];
  });
  await sync(seed);
}

/** Three made-up decisions under Onboarding tour's wayfinder map, one done, one blocked. */
async function addChildren(seed: Seed) {
  const screens = addIssue(h.project, {
    title: "Which screens does the tour show?",
    labels: ["wayfinder:grilling"],
  });
  const others = addIssue(h.project, {
    title: "How do other apps teach?",
    labels: ["wayfinder:research"],
    state: "closed",
  });
  const first = addIssue(h.project, {
    title: "Prototype the first step",
    labels: ["wayfinder:prototype"],
    blockedBy: [screens],
  });
  editIssue(h.project, await issueOf("Onboarding tour"), (issue) => {
    issue.subIssues = [screens, others, first];
  });
  await sync(seed);
}

/** The Session page's switch between its Reading and Terminal views. */
const view = (page: Page, name: "Reading" | "Terminal") =>
  page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });

/** Drops focus, so no focus ring or blinking caret reaches a picture. */
const blur = (page: Page) =>
  page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

/**
 * A clock earlier than anything the harness stamps, so every relative time reads "just now"
 * and no date in a picture moves between runs.
 */
const CLOCK = new Date("2026-12-01T09:00:00Z");

/** Where the seeded folders seem to be, in place of the harness's throwaway one: a Mac's Home. */
const PLACEHOLDER_HOME = "/Users/owner";

/** How far a picture may drift before it fails: under a word's worth of a label. */
const TOLERANCE = { maxDiffPixels: 100 };

let h: Harness;

test.beforeEach(async ({ context }) => {
  h = await startHarness({ webDir: resolve("dist/web") });
  await context.setExtraHTTPHeaders({ "Tailscale-User-Login": LOGIN });
});

test.afterEach(async ({ page }) => {
  // A read still in flight as the test ends must not fail it when the harness goes.
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await h.close();
});

/**
 * Two Workspaces, alpha and beta, with made-up Ideas in the Idea queue and at several Stages of
 * the Grill and Wayfinder Flows, one of them Waiting. All through the API, as the Owner's
 * Device would.
 */
async function seed(): Promise<Seed> {
  const beta = join(h.root, "projects", "beta");
  mkdirSync(beta, { recursive: true });
  // A project folder that isn't a Workspace yet, for the New Workspace sheet.
  mkdirSync(join(h.root, "projects", "gamma"), { recursive: true });
  const workspace = async (folder: string) =>
    (await h.api<{ id: string }>("POST", "/api/workspaces", { folder })).body.id;
  const ids = { alpha: await workspace(h.project), beta: await workspace(beta) };

  const ideas: Record<string, string> = {};
  const { stages, flows } = await h.state();
  const stage = (name: string) => stages.find((each) => each.name === name)?.id;
  const flow = (name: string) => flows.find((each) => each.name === name)?.id;
  const idea = async (workspaceId: string, title: string) => {
    const made = await h.api<{ id: string }>(
      "POST",
      `/api/workspaces/${workspaceId}/ideas`,
      {
        title,
      },
    );
    // One at a time, each with its Issue, so the Issues' numbers are the same every run.
    await expect
      .poll(
        async () =>
          (await h.state()).ideas.find((each) => each.id === made.body.id)?.issue,
      )
      .toMatch(/^#\d+$/);
    ideas[title] = made.body.id;
    return made.body.id;
  };
  const move = (id: string, stageName: string, flowName: string) =>
    h.api("POST", `/api/ideas/${id}/moves`, {
      to: stage(stageName),
      flowId: flow(flowName),
    });

  await idea(ids.alpha, "Offline drafts");
  await idea(ids.alpha, "Keyboard shortcuts");
  const waiting = await idea(ids.alpha, "Share sheet");
  await move(waiting, "Grill", "Grill");
  await move(await idea(ids.alpha, "Dark mode"), "Spec", "Grill");
  await move(await idea(ids.alpha, "Export to CSV"), "Build", "Grill");
  await move(await idea(ids.alpha, "Onboarding tour"), "Chart", "Wayfinder");
  await move(await idea(ids.alpha, "Search everything"), "Wayfind", "Wayfinder");
  await idea(ids.beta, "Price alerts");
  await move(await idea(ids.beta, "Weekly digest"), "Grill", "Grill");
  // Every Move has reached GitHub, so no chip says "Not synced yet".
  await expect
    .poll(async () => (await h.state()).ideas.filter((each) => each.unsynced).length)
    .toBe(0);

  // The Waiting one: the Session its Move to Grill opened, whose stand-in `claude` asks the
  // Owner a question. Its own, so its Idea has one conversation, as the Owner's would.
  let sessionId = "";
  await expect
    .poll(async () => {
      sessionId =
        (await h.state()).sessions.find((each) => each.ideaId === waiting)?.id ?? "";
      return sessionId;
    })
    .not.toBe("");
  await expect.poll(() => h.screen(sessionId)).toContain("/grill-with-docs");
  // A made-up Grill turn for the Reading view, ending on the question it waits on.
  await h.send(sessionId, "/transcript grill");
  // On disk before any scene closes the Session, or Recover rightly says it's missing (issue 694).
  await expect.poll(() => h.screen(sessionId)).toContain("wrote transcript grill");
  return { ...ids, ideas, waiting: sessionId };
}

/**
 * Shows the harness's throwaway folder as a Mac's Home in everything the page reads, and maps
 * it back in what the page asks.
 */
async function placeholderHome(page: Page) {
  // The changes stream never ends, so it passes untouched; it names no folder.
  const reads = (url: URL) =>
    url.pathname.startsWith("/api/") && url.pathname !== "/api/events";
  await page.route(reads, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    // A read that names a placeholder folder, as the folder picker's next step does, asks the
    // Host for the real one.
    const url = route
      .request()
      .url()
      .replaceAll(encodeURIComponent(PLACEHOLDER_HOME), encodeURIComponent(h.root))
      .replaceAll(PLACEHOLDER_HOME, h.root);
    // A Host that is down refuses the read, as it would the page's own: the host-lost scene
    // stops it on purpose, and a poll can be in flight when it does.
    const response = await route.fetch({ url }).catch(() => undefined);
    if (!response) return route.abort("connectionrefused");
    const type = response.headers()["content-type"] ?? "";
    if (!type.includes("application/json")) return route.fulfill({ response });
    const body = (await response.text()).replaceAll(h.root, PLACEHOLDER_HOME);
    await route.fulfill({ response, body });
  });
}

/**
 * Waits for every animation that will end to end by itself, as the Owner sees the page, and
 * again for any that started meanwhile, as the terminal's screen arriving once Claude Code is
 * ready (issue 678), until a frame passes with none running.
 */
async function atRest(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (;;) {
      const running = document
        .getAnimations()
        .filter(
          (each) =>
            each.playState === "running" &&
            each.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
        );
      if (running.length === 0) return;
      await Promise.all(running.map((each) => each.finished.catch(() => undefined)));
      await new Promise((frame) => requestAnimationFrame(frame));
    }
  });
}

/** How many animations that will end are still running on the page. */
function runningAnimations(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(
          (each) =>
            each.playState === "running" &&
            each.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
        ).length,
  );
}

for (const scene of SCENES) {
  for (const appearance of scene.appearances) {
    test(
      `the ${scene.name} screenshot in ${appearance} matches the docs`,
      chromiumOnly("the docs' pictures are drawn in Chromium on a Pixel 7"),
      async ({ page }) => {
        const ids = await seed();
        await page.clock.setFixedTime(CLOCK);
        await page.emulateMedia({ colorScheme: appearance, reducedMotion: "reduce" });
        await placeholderHome(page);
        await scene.open(page, ids);
        await page.evaluate(() => document.fonts.ready);
        // Ticket 664: the picture is of the page at rest. An animation still running (a section's
        // fade in) would be finished by the screenshot, painting its text on a layer of its own,
        // a pixel off from where it rests once the animation has ended by itself.
        await atRest(page);
        expect(await runningAnimations(page)).toBe(0);
        await expect(page).toHaveScreenshot(`${scene.name}-${appearance}.png`, {
          ...TOLERANCE,
          ...(scene.maxDiffPixels ? { maxDiffPixels: scene.maxDiffPixels } : {}),
          animations: "disabled",
          caret: "hide",
          // At the phone's own pixel density, so the README's picture is sharp on a phone too.
          scale: "device",
        });
      },
    );
  }
}
