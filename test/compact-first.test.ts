import { afterEach, beforeEach, expect, test } from "vitest";
import type { Idea, MoveResponse, Stage, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * Ticket 658 (#652): a Move onto a Continue Stage that asks to compact first sends `/compact`
 * with what the Stage needs to keep, waits for Claude Code to finish compacting, then types the
 * Stage's Prompt, unsent as always (ADR 0006).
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

const COMPACT_FOR_SPEC =
  "/compact Keep what the Spec Stage needs: the decisions made, the open questions and the Issue.";

async function stage(name: string): Promise<Stage> {
  const found = (await h.state()).stages.find((each) => each.name === name);
  if (!found) throw new Error(`No ${name}`);
  return found;
}

function move(ideaId: string, body: Record<string, unknown>) {
  return h.api<MoveResponse>("POST", `/api/ideas/${ideaId}/moves`, body);
}

/**
 * "Dark mode" at Grill, its Session ready and grilled once: the Grill Prompt replaced by a sent
 * answer, so Claude Code's input is empty, as after a grilling.
 */
async function grilling(): Promise<{ idea: string; session: string }> {
  const { body } = await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
    title: "Dark mode",
  });
  const moved = await move(body.id, { to: (await stage("Grill")).id });
  const session = moved.body.sessionId as string;
  await eventually(async () =>
    expect(await h.screen(session)).toContain("/grill-with-docs"),
  );
  await h.send(session, "first answer");
  await eventually(async () =>
    expect(await h.screen(session)).toContain("got: first answer"),
  );
  return { idea: body.id, session };
}

/** What the stand-in launched `n`th was sent, line by line, and what was pasted into it. */
const launch = (n: number) => {
  const found = h.launches()[n];
  return { sent: found?.input.split("\n") ?? [], pastes: found?.pastes ?? [] };
};

test("a Move that asks to compact first sends /compact, then types the Prompt once it has finished", async () => {
  const { idea, session } = await grilling();
  const release = h.holdCompaction();
  const moved = await move(idea, { to: (await stage("Spec")).id, compactFirst: true });
  expect(moved.body.sessionId).toBe(session);
  await eventually(() => expect(launch(0).sent).toContain(COMPACT_FOR_SPEC));
  await pause(1000);
  expect(launch(0).pastes.some((paste) => paste.startsWith("/to-spec"))).toBe(false);

  release();
  await eventually(() => expect(launch(0).pastes.at(-1)).toMatch(/^\/to-spec/));
  expect(launch(0).sent.some((line) => line.startsWith("/to-spec"))).toBe(false);
});

test("a Move that doesn't ask types the Prompt as before, with no /compact", async () => {
  const { idea } = await grilling();
  await move(idea, { to: (await stage("Spec")).id });
  await eventually(() => expect(launch(0).pastes.at(-1)).toMatch(/^\/to-spec/));
  expect(launch(0).sent.some((line) => line.startsWith("/compact"))).toBe(false);
});

test("a Route taken with the ask compacts the same way", async () => {
  const { idea } = await grilling();
  const spec = await stage("Spec");
  const route = (await stage("Grill")).routes.find((each) => each.toStageId === spec.id);
  if (!route) throw new Error("No Route from Grill to Spec");
  await move(idea, { route: route.id, compactFirst: true });
  await eventually(() => expect(launch(0).sent).toContain(COMPACT_FOR_SPEC));
  await eventually(() => expect(launch(0).pastes.at(-1)).toMatch(/^\/to-spec/));
});

test("a Move onto a Fresh Stage ignores the ask: there is no conversation to compact", async () => {
  const { idea } = await grilling();
  const moved = await move(idea, {
    to: (await stage("Prototype")).id,
    compactFirst: true,
  });
  expect(moved.status).toBe(200);
  await eventually(() => expect(h.launches()).toHaveLength(2));
  await pause(500);
  expect(launch(0).sent.some((line) => line.startsWith("/compact"))).toBe(false);
  expect(launch(1).sent.some((line) => line.startsWith("/compact"))).toBe(false);
});

test("the ask is true or false", async () => {
  const { idea } = await grilling();
  const moved = await move(idea, { to: (await stage("Spec")).id, compactFirst: "yes" });
  expect(moved.status).toBe(400);
});

test("while Claude Code is Waiting, /compact waits for the Owner's answer", async () => {
  const { idea, session } = await grilling();
  await h.send(session, "/ask");
  await eventually(async () =>
    expect(
      (await h.state()).sessions.find((each) => each.id === session)?.attention,
    ).toBe("waiting"),
  );
  await move(idea, { to: (await stage("Spec")).id, compactFirst: true });
  await pause(1500);
  expect(launch(0).sent.some((line) => line.startsWith("/compact"))).toBe(false);

  await h.send(session, "yes");
  await eventually(() => expect(launch(0).sent).toContain(COMPACT_FOR_SPEC));
  await eventually(() => expect(launch(0).pastes.at(-1)).toMatch(/^\/to-spec/));
});

test("a conversation carried on in a new Session compacts once it is ready", async () => {
  const { idea, session } = await grilling();
  await h.api("DELETE", `/api/sessions/${session}`);
  const moved = await move(idea, { to: (await stage("Spec")).id, compactFirst: true });
  expect(moved.body.sessionId).not.toBe(session);
  await eventually(() => expect(launch(1).sent).toContain(COMPACT_FOR_SPEC));
  await eventually(() => expect(launch(1).pastes.at(-1)).toMatch(/^\/to-spec/));
});

test("a restart while compacting waits for it to finish, without sending /compact again", async () => {
  const { idea } = await grilling();
  const release = h.holdCompaction();
  await move(idea, { to: (await stage("Spec")).id, compactFirst: true });
  await eventually(() => expect(launch(0).sent).toContain(COMPACT_FOR_SPEC));
  await h.restart();
  await pause(1500);
  release();
  await eventually(() => expect(launch(0).pastes.at(-1)).toMatch(/^\/to-spec/));
  expect(launch(0).sent.filter((line) => line.startsWith("/compact"))).toHaveLength(1);
});
