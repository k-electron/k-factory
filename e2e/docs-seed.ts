import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import type { Harness } from "../test/harness.ts";

/**
 * The made-up world the docs' pictures (docs-screenshots.spec.ts) and the README's walkthroughs
 * (walkthrough.spec.ts) show: two Workspaces seeded through the API, and the harness's throwaway
 * folder shown as a Mac's Home. Never the Host or a real Workspace.
 */

/** What the seed made, for a scene or the walkthrough to open. */
export interface Seed {
  alpha: string;
  beta: string;
  /** Ideas by title. */
  ideas: Record<string, string>;
  /** The Waiting Idea's Session. */
  waiting: string;
}

/** Where the seeded folders seem to be, in place of the harness's throwaway one: a Mac's Home. */
const PLACEHOLDER_HOME = "/Users/owner";

/**
 * Two Workspaces, alpha and beta, with made-up Ideas in the Idea queue and at several Stages of
 * the Grill and Wayfinder Flows, one of them Waiting. All through the API, as the Owner's
 * Device would.
 */
export async function seed(h: Harness): Promise<Seed> {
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
export async function placeholderHome(page: Page, h: Harness) {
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
