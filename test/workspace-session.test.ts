/**
 * A Workspace Session (ticket 199, ADR 0031): Skills setup's Session, which belongs to the
 * Workspace rather than an Idea, driven over HTTP with real tmux and the stand-in Claude Code.
 */
import { rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

const SETUP = "/setup-matt-pocock-skills";

async function workspace(folder = h.project): Promise<Workspace> {
  const { status, body } = await h.api<Workspace>("POST", "/api/workspaces", { folder });
  expect(status).toBe(201);
  return body;
}

function openSetup(workspaceId: string) {
  return h.api<{ sessionId: string }>(
    "POST",
    `/api/workspaces/${workspaceId}/skills-setup`,
  );
}

/** A Workspace with its setup Session open, once the command is typed in. */
async function setupOpen() {
  const ws = await workspace();
  const opened = await openSetup(ws.id);
  expect(opened.status).toBe(201);
  const sessionId = opened.body.sessionId;
  await eventually(async () => expect(await h.screen(sessionId)).toContain(SETUP));
  return { ws, sessionId };
}

function launched(count: number) {
  return eventually(() => {
    const all = h.launches();
    expect(all).toHaveLength(count);
    return all;
  });
}

async function sessionOf(sessionId: string) {
  return (await h.state()).sessions.find((s) => s.id === sessionId);
}

test("taking the offer opens a Session for the Workspace in its folder, with Opus in focus view and the setup command typed but not sent", async () => {
  const { ws, sessionId } = await setupOpen();
  const [launch] = await launched(1);
  expect(launch?.cwd).toBe(h.project);
  const args = launch?.args ?? [];
  expect(args[0]).toBe("--session-id");
  // Default effort passes no flag; no advisor is the advisor turned off.
  expect(args.slice(2)).toEqual(["--model", "opus", "--settings", expect.any(String)]);
  expect(launch?.advisorDisabled).toBe("1");
  const settings = JSON.parse(args[args.indexOf("--settings") + 1] ?? "{}");
  expect(settings.viewMode).toBe("focus");
  expect(launch?.noFlicker).toBe("1");

  await pause(300);
  const typed = h.launches()[0];
  expect(typed?.pastes).toEqual([SETUP]);
  expect(typed?.input).toBe(""); // nothing sent
  expect(await h.screen(sessionId)).not.toContain("got:");

  const state = await h.state();
  expect(state.sessions).toMatchObject([
    {
      id: sessionId,
      workspaceId: ws.id,
      ideaId: null,
      stageId: null,
      state: "running",
      finished: false,
      launch: { model: "opus", effort: "default", advisor: "off" },
    },
  ]);
  // Idea-only records leave it out: it was opened by no Move and at no Stage.
  expect(state.sessionOpens).toEqual([]);
  expect(state.moves).toEqual([]);
});

test("opening setup again while its Session runs returns the same Session", async () => {
  const { ws, sessionId } = await setupOpen();
  const again = await openSetup(ws.id);
  expect(again.status).toBe(201);
  expect(again.body.sessionId).toBe(sessionId);
  await pause(300);
  expect(h.launches()).toHaveLength(1);
  expect(h.launches()[0]?.pastes).toEqual([SETUP]); // not typed twice
});

test("opening setup after its Session exited closes that one and starts afresh", async () => {
  const { ws, sessionId } = await setupOpen();
  await h.send(sessionId, "/exit");
  await eventually(async () =>
    expect((await sessionOf(sessionId))?.state).toBe("exited"),
  );
  const again = await openSetup(ws.id);
  expect(again.body.sessionId).not.toBe(sessionId);
  const launches = await launched(2);
  expect(launches[1]?.args[0]).toBe("--session-id");
  expect(await h.tmux.hasSession(sessionId)).toBe(false);
  expect((await sessionOf(sessionId))?.ending).toEqual({ kind: "closed" });
});

test("Close ends the Workspace Session like any Session", async () => {
  const { sessionId } = await setupOpen();
  expect((await h.api("DELETE", `/api/sessions/${sessionId}`)).status).toBe(204);
  expect(await h.tmux.hasSession(sessionId)).toBe(false);
  expect(await sessionOf(sessionId)).toMatchObject({
    state: "stopped",
    ending: { kind: "closed" },
  });
});

test("an Exited Workspace Session carries on in its folder with its Launch options", async () => {
  const { sessionId } = await setupOpen();
  await h.send(sessionId, "hello");
  await h.send(sessionId, "/exit");
  await eventually(async () =>
    expect((await sessionOf(sessionId))?.state).toBe("exited"),
  );
  const carried = await h.api<{ sessionId: string }>(
    "POST",
    `/api/sessions/${sessionId}/carry-on`,
  );
  expect(carried.status).toBe(201);
  const [, resumed] = await launched(2);
  expect(resumed?.cwd).toBe(h.project);
  expect(resumed?.args.slice(0, 1)).toEqual(["--resume"]);
  expect(resumed?.args).toContain("opus");
  expect(await sessionOf(carried.body.sessionId)).toMatchObject({
    workspaceId: (await h.state()).workspaces[0]?.id,
    ideaId: null,
  });
  expect((await h.state()).sessionOpens).toEqual([]);
});

test("deleting the Workspace ends its Workspace Session", async () => {
  const { ws, sessionId } = await setupOpen();
  expect((await h.api("DELETE", `/api/workspaces/${ws.id}`)).status).toBe(204);
  expect(await h.tmux.hasSession(sessionId)).toBe(false);
  expect((await h.state()).sessions).toEqual([]);
});

test("setup can't open in a Workspace whose folder is missing, or one that doesn't exist", async () => {
  const ws = await workspace();
  rmSync(join(h.project), { recursive: true, force: true });
  expect((await openSetup(ws.id)).status).toBe(409);
  expect((await openSetup("nope")).status).toBe(404);
  await pause(200);
  expect(h.launches()).toHaveLength(0);
});
