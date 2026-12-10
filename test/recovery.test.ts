import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

/** The conversation k-factory keeps for Session `id`, read from its database. */
function storedConversationOf(id: string): string | undefined {
  const store = new Store(join(h.root, "data"));
  try {
    return store.conversationOf(id);
  } finally {
    store.close();
  }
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

/**
 * Stops the `tmux wait-for` k-factory runs until Session `id` is ready, as a busy machine can
 * leave a process unscheduled. Returns what lets it run again, safe to call twice.
 */
async function stallReadyWait(id: string): Promise<() => void> {
  const pids = await eventually(() => {
    const found = spawnSync("pgrep", ["-f", `wait-for kf-ready-${id}`])
      .stdout.toString()
      .split("\n")
      .filter(Boolean)
      .map(Number);
    expect(found).not.toHaveLength(0);
    return found;
  });
  for (const pid of pids) process.kill(pid, "SIGSTOP");
  return () => {
    for (const pid of pids) {
      try {
        process.kill(pid, "SIGCONT");
      } catch {
        // It has gone.
      }
    }
  };
}

const realPath = process.env.PATH;
afterEach(() => {
  process.env.PATH = realPath;
});

/**
 * Puts a `tmux` first on k-factory's PATH that runs the real one and counts each `new-session`
 * tmux turned away. Returns the count so far.
 */
function noteFailedNewSessions(): () => number {
  const real = spawnSync("sh", ["-c", "command -v tmux"]).stdout.toString().trim();
  const bin = join(h.root, "tmux-noting");
  const notes = join(bin, "failed-new-sessions");
  mkdirSync(bin, { recursive: true });
  writeFileSync(notes, "");
  writeFileSync(
    join(bin, "tmux"),
    [
      "#!/bin/sh",
      `"${real}" "$@"`,
      "status=$?",
      `case " $* " in *" new-session "*) [ "$status" -ne 0 ] && echo >> "${notes}";; esac`,
      'exit "$status"',
    ].join("\n"),
    { mode: 0o755 },
  );
  process.env.PATH = `${bin}:${realPath}`;
  return () => readFileSync(notes, "utf8").length;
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
    // Once k-factory has kept the report, everything tmux held goes.
    await eventually(() => expect(storedConversationOf(sessionId)).toBe(cleared));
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

  test("a Move while the killed tmux server is still going waits for it, keeping the launch conversation", async () => {
    // Ticket 207: tmux goes only once its last client has left. k-factory's own wait for this
    // Session to be ready is one, so stalling it holds tmux in its last moments, where it
    // lists no Sessions but turns a new one away, as a loaded machine does by chance.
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
    const resume = await stallReadyWait(sessionId);
    try {
      await h.tmux.killServer();
      await eventually(async () => expect(await stateOf(sessionId)).toBe("stopped"));
      release();

      const turnedAway = noteFailedNewSessions();
      const moving = h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
        to: await stageId("Spec"),
      });
      await eventually(() => expect(turnedAway()).toBeGreaterThan(0));
      resume();
      expect((await moving).status).toBe(200);
    } finally {
      resume();
    }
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

const CARRY_ON = "Carry on where you stopped. Check the working tree first.";

async function sessionOf(sessionId: string) {
  const session = (await h.state()).sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("no such Session");
  return session;
}

async function carryOn(sessionId: string): Promise<string> {
  const carried = await h.api<{ sessionId: string }>(
    "POST",
    `/api/sessions/${sessionId}/carry-on`,
  );
  expect(carried.status).toBe(201);
  return carried.body.sessionId;
}

/** The newest launch once there are `count`, and the Prompt typed into it. */
async function launchNumber(count: number) {
  return eventually(() => {
    const launch = h.launches()[count - 1];
    expect(launch?.pastes).toHaveLength(1);
    return launch as NonNullable<typeof launch>;
  });
}

const flag = (args: string[], name: string) => args[args.indexOf(name) + 1];

/** A Grill Session whose conversation is saved, since Claude Code saves one only once it has a message. */
async function talking(): Promise<string> {
  const { sessionId } = await grilling();
  await h.send(sessionId, "hello");
  await eventually(async () => expect(await h.screen(sessionId)).toContain("got: hello"));
  return sessionId;
}

describe("a stopped Session says why and carries on in one tap (#149)", () => {
  test("killed Claude Code: Exited by its signal, then Carry on resumes it", async () => {
    const sessionId = await talking();
    const first = h.launches()[0];
    const launchedWith = first?.args[1] as string;
    process.kill(first?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending).toEqual({
        kind: "exited",
        code: null,
        signal: 9,
      }),
    );

    const carried = await carryOn(sessionId);
    const resumed = await launchNumber(2);
    expect(resumed.args.slice(0, 2)).toEqual(["--resume", launchedWith]);
    expect(resumed.pastes[0]).toBe(CARRY_ON);
    const session = await sessionOf(carried);
    expect(session.stageId).toBe(await stageId("Grill"));
    expect(session.state).toBe("running");
    // The stopped one is closed, so it offers no second Carry on.
    expect(await sessionOf(sessionId)).toMatchObject({
      state: "stopped",
      ending: { kind: "closed" },
    });
  });

  test("killed again after a Carry on: the resumed Claude Code's signal, with no second launch", async () => {
    const sessionId = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending?.kind).toBe("exited"),
    );
    const carried = await carryOn(sessionId);
    const resumed = await launchNumber(2);

    process.kill(resumed.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(carried)).ending).toEqual({
        kind: "exited",
        code: null,
        signal: 9,
      }),
    );
    // A killed resume is not "nothing to resume": no fresh conversation starts after it.
    await pause(300);
    expect(h.launches()).toHaveLength(2);
  });

  test("a Session carries on once: a second Carry on, or one of a closed Session, is refused", async () => {
    const sessionId = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending?.kind).toBe("exited"),
    );
    const [first, second] = await Promise.all([
      h.api("POST", `/api/sessions/${sessionId}/carry-on`),
      h.api("POST", `/api/sessions/${sessionId}/carry-on`),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect((await h.api("POST", `/api/sessions/${sessionId}/carry-on`)).status).toBe(409);
    await launchNumber(2);
    expect(h.launches()).toHaveLength(2);
  });

  test("/exit: Exited with Claude Code's exit code", async () => {
    const { sessionId } = await grilling();
    await h.send(sessionId, "/exit");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending).toEqual({
        kind: "exited",
        code: 0,
        signal: null,
      }),
    );
  });

  test("killed tmux server: Stopped, then Carry on resumes with the Session's own Launch options", async () => {
    const sessionId = await talking();
    const launchedWith = h.launches()[0]?.args[1] as string;
    const model = flag(h.launches()[0]?.args ?? [], "--model");
    await h.tmux.killServer();
    await eventually(async () =>
      expect(await sessionOf(sessionId)).toMatchObject({
        state: "stopped",
        ending: { kind: "stopped" },
      }),
    );
    // The Stage has changed since: Carry on keeps what the Session had, whatever the policy.
    const grill = await stageId("Grill");
    const other = model === "sonnet" ? "haiku" : "sonnet";
    await h.api("PATCH", `/api/stages/${grill}`, {
      policy: "fresh",
      launch: { model: other },
    });

    await carryOn(sessionId);
    const resumed = await launchNumber(2);
    expect(resumed.args.slice(0, 2)).toEqual(["--resume", launchedWith]);
    expect(flag(resumed.args, "--model")).toBe(model);
    expect(resumed.cwd).toBe(h.project);
    expect(resumed.pastes[0]).toBe(CARRY_ON);
  });

  test("Host reboot: a new k-factory with no tmux server shows Stopped and carries on", async () => {
    const sessionId = await talking();
    const launchedWith = h.launches()[0]?.args[1] as string;
    await pause(600);
    await h.restart({ reboot: true });
    expect(await sessionOf(sessionId)).toMatchObject({
      state: "stopped",
      ending: { kind: "stopped" },
    });

    await carryOn(sessionId);
    const resumed = await launchNumber(2);
    expect(resumed.args.slice(0, 2)).toEqual(["--resume", launchedWith]);
  });

  test("a Session the Owner closed says so, and a running one can't be carried on", async () => {
    const { sessionId } = await grilling();
    const running = await h.api("POST", `/api/sessions/${sessionId}/carry-on`);
    expect(running.status).toBe(409);
    expect((await sessionOf(sessionId)).ending).toBeNull();

    await h.api("DELETE", `/api/sessions/${sessionId}`);
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending).toEqual({ kind: "closed" }),
    );
  });
});

describe("a lost conversation is never replaced silently (#150)", () => {
  /** A Grill Session stopped by a crash, with what Claude Code saved of it gone. */
  async function crashedAndLost(): Promise<{ sessionId: string; launchedWith: string }> {
    const sessionId = await talking();
    const first = h.launches()[0];
    const launchedWith = first?.args[1] as string;
    process.kill(first?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending?.kind).toBe("exited"),
    );
    h.loseConversation(launchedWith);
    return { sessionId, launchedWith };
  }

  test("a missing transcript: Carry on starts a new conversation, and the Session says so", async () => {
    const { sessionId, launchedWith } = await crashedAndLost();
    const carried = await carryOn(sessionId);

    // The resume fails, and the launcher's fallback starts the same id afresh.
    const fresh = await launchNumber(3);
    expect(fresh.args.slice(0, 2)).toEqual(["--session-id", launchedWith]);
    expect(fresh.pastes[0]).toBe(CARRY_ON);
    await eventually(async () =>
      expect((await sessionOf(carried)).conversationNotFound).toBe(true),
    );
    expect((await sessionOf(sessionId)).conversationNotFound).toBe(false);

    // It is recorded, so it outlives tmux and a restart.
    await h.restart({ reboot: true });
    expect((await sessionOf(carried)).conversationNotFound).toBe(true);
  });

  test("a resumed Claude Code that later ends with an error has not lost its conversation", async () => {
    const sessionId = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending?.kind).toBe("exited"),
    );
    const carried = await carryOn(sessionId);
    await launchNumber(2);
    await h.send(carried, "/fail");
    // The launcher's fallback runs, and fails at once: the conversation is in use.
    await eventually(async () =>
      expect((await sessionOf(carried)).ending).toMatchObject({
        kind: "exited",
        code: 1,
      }),
    );
    expect(h.launches()).toHaveLength(3);
    expect((await sessionOf(carried)).conversationNotFound).toBe(false);
  });

  test("a resume that finds its conversation says nothing", async () => {
    const sessionId = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).ending?.kind).toBe("exited"),
    );
    const carried = await carryOn(sessionId);
    await launchNumber(2);
    await pause(1500);
    expect((await sessionOf(carried)).conversationNotFound).toBe(false);
  });

  test("a fresh Session's new conversation is not a lost one", async () => {
    const sessionId = await talking();
    await pause(1500);
    expect((await sessionOf(sessionId)).conversationNotFound).toBe(false);
  });
});

describe("a k-factory restart types the Prompts it still owed (#151)", () => {
  /** A new Idea moved to Grill, whose Claude Code has started but not reported it is ready. */
  async function grillingNotReady(): Promise<{ sessionId: string; release: () => void }> {
    const release = h.holdReady();
    const ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
      .body;
    const idea = (
      await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
        title: "Faster sync",
      })
    ).body;
    const sessionId = await moveTo(idea.id, "Grill");
    await eventually(async () =>
      expect(await h.screen(sessionId)).toContain("fake claude ready"),
    );
    return { sessionId, release };
  }

  test("a restart before Claude Code is ready: the Session stays running and its Prompt is typed once, unsent", async () => {
    const { sessionId, release } = await grillingNotReady();
    await h.restart();
    expect(await stateOf(sessionId)).toBe("running");

    release();
    await eventually(() =>
      expect(h.launches()[0]?.pastes).toEqual([
        expect.stringMatching(/^\/grill-with-docs\n/),
      ]),
    );
    await pause(800);
    expect(h.launches()[0]?.pastes).toHaveLength(1);
    expect(h.launches()[0]?.input).toBe("");
  });

  test("a restart with the Session stopped drops its Prompt, and a later Session never gets it", async () => {
    const { sessionId, release } = await grillingNotReady();
    await h.restart({ reboot: true });
    await eventually(async () => expect(await stateOf(sessionId)).toBe("stopped"));
    release();

    await carryOn(sessionId);
    // Nothing was saved to resume, so the Carry on's resume falls back to a new conversation.
    const resumed = await eventually(() => {
      const launch = h.launches().at(-1);
      expect(h.launches()).toHaveLength(3);
      expect(launch?.pastes).toHaveLength(1);
      return launch;
    });
    await pause(800);
    expect(resumed?.pastes).toEqual([CARRY_ON]);
  });

  test("a restart after the Prompt was typed types nothing again", async () => {
    await grilling();
    await pause(300);
    await h.restart();
    await pause(1200);
    expect(h.launches()[0]?.pastes).toHaveLength(1);
  });

  test("a Session still starting at a restart, with nothing owed, gets a later Prompt only once it is ready", async () => {
    const grill = await stageId("Grill");
    expect((await h.api("PATCH", `/api/stages/${grill}`, { prompt: "" })).status).toBe(
      204,
    );
    const { sessionId, release } = await grillingNotReady();
    const ideaId = (await sessionOf(sessionId)).ideaId;
    await h.restart();

    expect(await moveTo(ideaId, "Spec")).toBe(sessionId);
    await pause(600);
    expect(h.launches()[0]?.pastes).toEqual([]);
    release();
    await eventually(() =>
      expect(h.launches()[0]?.pastes).toEqual([expect.stringMatching(/^\/to-spec\n/)]),
    );
  });
});
