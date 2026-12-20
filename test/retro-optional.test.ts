import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, MoveResponse, Workspace } from "../src/shared/api.ts";
import { editIssue } from "./fixtures/fake-repo.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

/**
 * #892: Build merges its own PR, which closes the Idea's Issue, so the next sync puts the Idea
 * in Done before it reaches Retro. Retro stays optional: a Move from Done to Retro carries on
 * Build's conversation with `/retro`.
 */
let h: Harness;
let ws: Workspace;
beforeEach(async () => {
  h = await startHarness();
  ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project })).body;
});
afterEach(async () => {
  await h.close();
});

const sync = () => h.api("POST", `/api/workspaces/${ws.id}/sync`);

async function ideaOf(id: string): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.id === id);
}

async function moveTo(ideaId: string, stageName: string) {
  const stage = (await h.state()).stages.find((each) => each.name === stageName);
  const moved = await h.api<MoveResponse>("POST", `/api/ideas/${ideaId}/moves`, {
    to: stage?.id,
  });
  expect(moved.status).toBe(200);
  return moved.body.sessionId;
}

test("an Idea at Build whose Issue closes is Done, and a Move to Retro carries on Build's Session with /retro", async () => {
  const { body: created } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Export to CSV",
  });
  await eventually(async () => expect((await ideaOf(created.id))?.issue).toBe("#41"));
  const building = await moveTo(created.id, "Build");
  await eventually(async () =>
    expect(await h.screen(building as string)).toContain("/implement-spec"),
  );

  // Build's merge closes the Issue on GitHub.
  editIssue(h.project, 41, (issue) => {
    issue.state = "closed";
    issue.stateReason = "completed";
  });
  await sync();
  expect(await ideaOf(created.id)).toMatchObject({
    stageId: null,
    doneAt: expect.any(Number),
  });

  expect(await moveTo(created.id, "Retro")).toBe(building);
  await eventually(async () =>
    expect(h.launches()[0]?.pastes.at(-1)).toMatch(/^\/retro$/),
  );
  expect(h.launches()).toHaveLength(1);
  expect(h.launches()[0]?.input).toBe("");
  expect((await ideaOf(created.id))?.doneAt).toBeNull();
});
