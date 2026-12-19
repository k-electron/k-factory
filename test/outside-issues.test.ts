import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { addIssue } from "./fixtures/fake-repo.ts";
import { type Harness, startHarness } from "./harness.ts";

/**
 * #880: an Outside Issue, one opened by someone outside the repo, that the Owner labels `idea`
 * starts at Triage on the Triage Flow, as a child Idea starts on its decision's Flow, with no
 * Session until one is opened. The Owner's own Issues land in the Idea queue as before.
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

async function ideaOf(number: number): Promise<Idea | undefined> {
  return (await h.state()).ideas.find((idea) => idea.issue === `#${number}`);
}

async function stageId(name: string): Promise<string | undefined> {
  return (await h.state()).stages.find((stage) => stage.name === name)?.id;
}

async function flowId(name: string): Promise<string | undefined> {
  return (await h.state()).flows.find((flow) => flow.name === name)?.id;
}

test.each(["NONE", "CONTRIBUTOR"])(
  "an Outside Issue by %s with no stage label arrives at Triage on the Triage Flow, with no Session",
  async (authorAssociation) => {
    const number = addIssue(h.project, { title: "Export is slow", authorAssociation });
    await sync();
    expect(await ideaOf(number)).toMatchObject({
      stageId: await stageId("Triage"),
      flowId: await flowId("Triage"),
    });
    expect((await h.state()).sessions).toHaveLength(0);
  },
);

test("an Outside Issue with a stage label is placed by that label", async () => {
  const number = addIssue(h.project, {
    title: "Export is slow",
    labels: ["idea", "stage:grill"],
    authorAssociation: "NONE",
  });
  await sync();
  expect((await ideaOf(number))?.stageId).toBe(await stageId("Grill"));
});

test.each(["OWNER", "COLLABORATOR"])(
  "an Issue by its %s still arrives in the Idea queue",
  async (authorAssociation) => {
    const number = addIssue(h.project, { title: "Dark mode", authorAssociation });
    await sync();
    expect(await ideaOf(number)).toMatchObject({ stageId: null, flowId: null });
  },
);

test("with the Triage Flow gone, an Outside Issue arrives in the Idea queue", async () => {
  const triage = (await h.state()).flows.find((flow) => flow.name === "Triage");
  for (const id of triage?.stageIds ?? [])
    expect((await h.api("DELETE", `/api/stages/${id}`)).status).toBe(204);
  const number = addIssue(h.project, {
    title: "Export is slow",
    authorAssociation: "NONE",
  });
  await sync();
  expect(await ideaOf(number)).toMatchObject({ stageId: null, flowId: null });
});
