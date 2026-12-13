import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { Harness } from "../test/harness.ts";

/**
 * What the Host holds before the Owner lands, for the Storyboard walks (tickets 289 to 292): the
 * made-up Workspaces, Ideas and Sessions each Storyboard was walked with, made through the
 * Host's API as the Owner's Device would.
 */
export interface World {
  /** A Workspace on a project folder of its own, named `name`, made once. */
  workspace(name: string): Promise<string>;
  /** An Idea added to `workspace`'s Idea queue, once its Issue is opened. */
  idea(workspace: string, title: string): Promise<string>;
  /** Moves an Idea to a Stage on a Flow, as a Move on the board does. */
  move(idea: string, stage: string, flow: string): Promise<void>;
  /** The Session a Move opened for `idea`, once its stand-in shows its Prompt. */
  sessionOf(idea: string): Promise<string>;
  /** Waits until every Move has reached GitHub, so no chip says "Not synced yet". */
  synced(): Promise<void>;
}

export function worldOf(h: Harness): World {
  const workspaces = new Map<string, string>();
  return {
    async workspace(name) {
      const made = workspaces.get(name);
      if (made) return made;
      const folder = name === "alpha" ? h.project : join(h.root, "projects", name);
      mkdirSync(folder, { recursive: true });
      const { body } = await h.api<{ id: string }>("POST", "/api/workspaces", { folder });
      workspaces.set(name, body.id);
      return body.id;
    },
    async idea(workspace, title) {
      const { body } = await h.api<{ id: string }>(
        "POST",
        `/api/workspaces/${workspace}/ideas`,
        { title },
      );
      // One at a time, each with its Issue, so the Issues' numbers are the same every run.
      await expect
        .poll(
          async () => (await h.state()).ideas.find((each) => each.id === body.id)?.issue,
        )
        .toMatch(/^#\d+$/);
      return body.id;
    },
    async move(idea, stage, flow) {
      const { stages, flows } = await h.state();
      await h.api("POST", `/api/ideas/${idea}/moves`, {
        to: stages.find((each) => each.name === stage)?.id,
        flowId: flows.find((each) => each.name === flow)?.id,
      });
    },
    async sessionOf(idea) {
      let id = "";
      await expect
        .poll(async () => {
          id = (await h.state()).sessions.find((each) => each.ideaId === idea)?.id ?? "";
          return id;
        })
        .not.toBe("");
      // The stand-in echoes the Stage's Prompt after its `> ` once it has been typed in.
      await expect.poll(() => h.screen(id)).toMatch(/^> \S/m);
      return id;
    },
    async synced() {
      await expect
        .poll(async () => (await h.state()).ideas.filter((each) => each.unsynced).length)
        .toBe(0);
    },
  };
}

/**
 * Two Workspaces as Storyboards 1 and 3 were walked: alpha, with "Share sheet" Waiting at Grill
 * on a Grill question with options, running Sessions on Grill and Wayfinder (Wayfinder moved
 * last) and two Ideas in its Idea queue; beta, with one Idea queued and one at Grill. Returns
 * the Waiting Session.
 */
export async function alphaAndBeta(h: Harness): Promise<string> {
  const world = worldOf(h);
  const alpha = await world.workspace("alpha");
  const beta = await world.workspace("beta");
  await world.idea(alpha, "Offline drafts");
  await world.idea(alpha, "Keyboard shortcuts");
  const waiting = await world.idea(alpha, "Share sheet");
  await world.move(waiting, "Grill", "Grill");
  await world.move(await world.idea(alpha, "Dark mode"), "Spec", "Grill");
  await world.move(await world.idea(alpha, "Export to CSV"), "Build", "Grill");
  await world.move(await world.idea(alpha, "Onboarding tour"), "Chart", "Wayfinder");
  await world.move(await world.idea(alpha, "Search everything"), "Wayfind", "Wayfinder");
  await world.idea(beta, "Price alerts");
  await world.move(await world.idea(beta, "Weekly digest"), "Grill", "Grill");
  await world.synced();
  const session = await world.sessionOf(waiting);
  await expect.poll(() => h.screen(session)).toContain("/grill-with-docs");
  // A made-up Grill turn, ending on the question with options it waits on.
  await h.send(session, "/transcript grill");
  await expect
    .poll(
      async () =>
        (await h.state()).sessions.find((each) => each.id === session)?.attention,
    )
    .toBe("waiting");
  return session;
}

/** Puts `/setup-matt-pocock-skills` among the Owner's own skills on the Host, as on the walk's. */
export function installSetupSkill(h: Harness): void {
  const folder = join(h.claudeConfigDir, "skills", "setup-matt-pocock-skills");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "SKILL.md"), "---\nname: setup-matt-pocock-skills\n---\n");
}
