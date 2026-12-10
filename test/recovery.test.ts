import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Store } from "../src/server/store.ts";
import type { AppState, Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * #147, #148: Sessions survive a crash. Each failure is made for real: the tmux server or Claude Code
 * is killed, or k-factory restarts over the same database.
 */
let h: Harness;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.close();
});

async function stageId(name: string): Promise<string> {
  const stage = (await h.state()).stages.find((s) => s.name === name);
  if (!stage) throw new Error(`no Stage ${name}`);
  return stage.id;
}

async function moveTo(ideaId: string, stage: string): Promise<string> {
  const moved = await h.api<{ sessionId: string }>("POST", `/api/ideas/${ideaId}/moves`, {
    to: await stageId(stage),
  });
  expect(moved.status).toBe(200);
  return moved.body.sessionId;
}

/** A new Idea, moved to Grill, with its Grill Session ready. */
async function grilling(): Promise<{ idea: Idea; sessionId: string }> {
  const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
    .body;
  const idea = (
    await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, { title: "Faster sync" })
  ).body;
  const sessionId = await moveTo(idea.id, "Grill");
  await eventually(async () =>
    expect(await h.screen(sessionId)).toContain("/grill-with-docs"),
  );
  return { idea, sessionId };
}

async function stateOf(
  sessionId: string,
): Promise<AppState["sessions"][number]["state"]> {
  const session = (await h.state()).sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("no such Session");
  return session.state;
}

/** The conversation the Session's Claude Code reported last, once it is not `other`. */
async function reportedOtherThan(sessionId: string, other: string): Promise<string> {
  return eventually(async () => {
    const reported = await h.tmux.reported(sessionId);
    expect(reported?.conversation).toMatch(/^[0-9a-f-]{36}$/);
    expect(reported?.conversation).not.toBe(other);
    return reported?.conversation as string;
  });
}

describe("carrying on resumes the conversation a Session last reported (#148)", () => {
  test("after /clear, a killed tmux server, then a Move to a Continue Stage", async () => {
    const { idea, sessionId } = await grilling();
    const launchedWith = h.launches()[0]?.args[1] as string;
    await h.send(sessionId, "/clear");
    const cleared = await reportedOtherThan(sessionId, launchedWith);
    // The cleared conversation is saved once something is sent in it.
    await h.send(sessionId, "a message after the clear");
    await eventually(async () =>
      expect(await h.screen(sessionId)).toContain("got: a message after the clear"),
    );
    // Long enough for k-factory to have seen the report; then everything tmux held is gone.
    await pause(600);
    await h.tmux.killServer();
    await eventually(async () => expect(await stateOf(sessionId)).toBe("stopped"));

    await moveTo(idea.id, "Spec");
    const resumed = await eventually(() => {
      const launch = h.launches()[1];
      expect(launch).toBeDefined();
      return launch;
    });
    expect(resumed?.args.slice(0, 2)).toEqual(["--resume", cleared]);
  });

  test("a /clear just before the Session is stopped is kept without waiting for a poll", async () => {
    // No poll runs during the test, so only reading the report on the way out can keep it.
    await h.close();
    h = await startHarness({ sessionPollMs: 3_600_000 });
    const { idea, sessionId } = await grilling();
    const launchedWith = h.launches()[0]?.args[1] as string;
    await h.send(sessionId, "/clear");
    const cleared = await reportedOtherThan(sessionId, launchedWith);
    await h.send(sessionId, "a message after the clear");
    await eventually(async () =>
      expect(await h.screen(sessionId)).toContain("got: a message after the clear"),
    );
    await h.api("DELETE", `/api/sessions/${sessionId}`);
    await eventually(async () => expect(await stateOf(sessionId)).toBe("stopped"));

    await moveTo(idea.id, "Spec");
    const resumed = await eventually(() => {
      const launch = h.launches()[1];
      expect(launch).toBeDefined();
      return launch;
    });
    expect(resumed?.args.slice(0, 2)).toEqual(["--resume", cleared]);
  });

  test("a Session whose Claude Code never reported keeps the conversation it launched with", async () => {
    const release = h.holdReady();
    const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
      .body;
    const idea = (
      await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
        title: "Faster sync",
      })
    ).body;
    const sessionId = await moveTo(idea.id, "Grill");
    const launchedWith = await eventually(() => {
      const id = h.launches()[0]?.args[1];
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      return id as string;
    });
    await pause(600);
    await h.tmux.killServer();
    await eventually(async () => expect(await stateOf(sessionId)).toBe("stopped"));
    release();

    await moveTo(idea.id, "Spec");
    const resumed = await eventually(() => {
      const launch = h.launches()[1];
      expect(launch).toBeDefined();
      return launch;
    });
    expect(resumed?.args[1]).toBe(launchedWith);
  });

  test("back at a Stage after /clear, the cleared conversation gets the Stage's own Prompt", async () => {
    const { idea, sessionId } = await grilling();
    const launchedWith = h.launches()[0]?.args[1] as string;
    await h.send(sessionId, "/clear");
    await reportedOtherThan(sessionId, launchedWith);
    await moveTo(idea.id, "Spec");
    await moveTo(idea.id, "Grill");
    // The cleared conversation was never at Grill: the Return Prompt would point at nothing.
    const pastes = await eventually(() => {
      const got = h.launches()[0]?.pastes ?? [];
      expect(got).toHaveLength(3);
      return got;
    });
    expect(pastes[2]).toMatch(/^\/grill-with-docs/);
    expect(pastes[2]).not.toContain("back on this Idea");
  });

  test("keeps every conversation a Session was in, for Recover", async () => {
    const { sessionId } = await grilling();
    const launchedWith = h.launches()[0]?.args[1] as string;
    await h.send(sessionId, "/clear");
    const cleared = await reportedOtherThan(sessionId, launchedWith);
    await eventually(() => {
      const store = new Store(join(h.root, "data"));
      try {
        expect(store.conversationsOf(sessionId)).toEqual([launchedWith, cleared]);
      } finally {
        store.close();
      }
    });
  });
});
