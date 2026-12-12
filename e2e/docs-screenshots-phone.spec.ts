import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type Harness, LOGIN, startHarness } from "../test/harness.ts";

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
}

interface Scene {
  /** The picture's name: `docs/screenshots/<name>-<appearance>.png`. */
  name: string;
  appearances: Appearance[];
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
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await expect(
        page
          .getByRole("region", { name: "Grill" })
          .getByRole("button", { name: "Share sheet", exact: true }),
      ).toHaveAccessibleDescription(/Waiting for you/);
    },
  },
];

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
  const workspace = async (folder: string) =>
    (await h.api<{ id: string }>("POST", "/api/workspaces", { folder })).body.id;
  const ids = { alpha: await workspace(h.project), beta: await workspace(beta) };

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

  // The Waiting one: its Session's stand-in `claude` asks the Owner a question.
  const session = await h.api<{ sessionId: string }>(
    "POST",
    `/api/ideas/${waiting}/sessions`,
    {
      policy: "fresh",
    },
  );
  await expect.poll(() => h.screen(session.body.sessionId)).toContain("/grill-with-docs");
  await h.send(session.body.sessionId, "/ask");
  return ids;
}

/** Shows the harness's throwaway folder as a Mac's Home in everything the page reads. */
async function placeholderHome(page: Page) {
  // The changes stream never ends, so it passes untouched; it names no folder.
  const reads = (url: URL) =>
    url.pathname.startsWith("/api/") && url.pathname !== "/api/events";
  await page.route(reads, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    const type = response.headers()["content-type"] ?? "";
    if (!type.includes("application/json")) return route.fulfill({ response });
    const body = (await response.text()).replaceAll(h.root, PLACEHOLDER_HOME);
    await route.fulfill({ response, body });
  });
}

for (const scene of SCENES) {
  for (const appearance of scene.appearances) {
    test(`the ${scene.name} screenshot in ${appearance} matches the docs`, async ({
      page,
    }) => {
      const ids = await seed();
      await page.clock.setFixedTime(CLOCK);
      await page.emulateMedia({ colorScheme: appearance, reducedMotion: "reduce" });
      await placeholderHome(page);
      await scene.open(page, ids);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${scene.name}-${appearance}.png`, {
        ...TOLERANCE,
        animations: "disabled",
        caret: "hide",
        // At the phone's own pixel density, so the README's picture is sharp on a phone too.
        scale: "device",
      });
    });
  }
}
