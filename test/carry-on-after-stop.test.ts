import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import {
  CARRY_ON_TRIES_MS,
  nextTry,
  seenTurn,
  stoppedByItself,
} from "../src/server/carry-on-after-stop.ts";
import { Store } from "../src/server/store.ts";
import type { HeldSession } from "../src/server/tmux.ts";
import type { Idea, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * ADR 0068: a Session k-factory saw running that stops by itself carries on by itself, up to
 * three tries in a row.
 */

function held(over: Partial<HeldSession> = {}): HeldSession {
  return {
    state: "running",
    attention: null,
    turn: "yours",
    conversation: "",
    transcript: "",
    exit: null,
    conversationNotFound: false,
    nudges: 0,
    compactions: 0,
    context: null,
    plan: null,
    limitedAt: null,
    limitedNudges: null,
    promptTyped: false,
    ...over,
  };
}

describe("the turn a running Session is noted at", () => {
  test("Claude Code's turn, the Owner's, or Waiting on a question", () => {
    expect(seenTurn(held({ turn: "working" }))).toBe("working");
    expect(seenTurn(held({ turn: "yours" }))).toBe("yours");
    expect(seenTurn(held({ turn: "working", attention: "waiting" }))).toBe("waiting");
  });

  test("none before its hooks have marked one", () => {
    expect(seenTurn(held({ turn: null }))).toBeNull();
  });
});

describe("which stops are the Session's own", () => {
  test("a crash, a signal, or tmux and the Host going away", () => {
    expect(
      stoppedByItself(held({ state: "exited", exit: { code: 1, signal: null } })),
    ).toBe(true);
    expect(
      stoppedByItself(held({ state: "exited", exit: { code: null, signal: 9 } })),
    ).toBe(true);
    expect(stoppedByItself(undefined)).toBe(true);
  });

  test("not a clean exit, as after /exit, nor a running Session", () => {
    expect(
      stoppedByItself(held({ state: "exited", exit: { code: 0, signal: null } })),
    ).toBe(false);
    expect(stoppedByItself(held())).toBe(false);
  });
});

describe("the try a stop is answered with", () => {
  const AT = 1_800_000_000_000;
  const minutes = (n: number) => n * 60_000;

  test("the first, for a Session the Owner or a Move opened", () => {
    expect(nextTry({ carriedOnFrom: null, carryOnTry: 0, createdAt: AT }, AT + 1)).toBe(
      1,
    );
  });

  test("the next, for one that carried on by itself and stopped within ten minutes", () => {
    const carried = { carriedOnFrom: "s", carryOnTry: 2, createdAt: AT };
    expect(nextTry(carried, AT + minutes(9))).toBe(3);
  });

  test("the first again, for one that ran ten minutes or more", () => {
    const carried = { carriedOnFrom: "s", carryOnTry: 3, createdAt: AT };
    expect(nextTry(carried, AT + minutes(10))).toBe(1);
  });

  test("three tries, 5 seconds, a minute and five minutes after the stop", () => {
    expect(CARRY_ON_TRIES_MS).toEqual([5_000, 60_000, 300_000]);
  });
});

const CARRY_ON = "Carry on where you stopped. Check the working tree first.";

describe("a real Session that stops by itself (ADR 0068)", () => {
  let h: Harness;
  afterEach(async () => {
    await h.close();
  });

  let ws: Workspace;
  async function start(on = true, carryOnTriesMs?: number[]): Promise<void> {
    h = await startHarness({ carryOnAfterStop: on, carryOnTriesMs });
    ws = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project })).body;
  }

  /** A Grill Session whose conversation is saved, as Claude Code saves one after a message. */
  async function talking(): Promise<{ idea: Idea; sessionId: string }> {
    const idea = (
      await h.api<Idea>("POST", `/api/workspaces/${ws.id}/ideas`, {
        title: "Faster sync",
      })
    ).body;
    const grill = (await h.state()).stages.find((s) => s.name === "Grill");
    const { sessionId } = (
      await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
        to: grill?.id,
      })
    ).body;
    await eventually(async () =>
      expect(await h.screen(sessionId)).toContain("/grill-with-docs"),
    );
    await h.send(sessionId, "hello");
    // The reply is over once the prompt is back: its Stop hook has run by then.
    await eventually(async () =>
      expect(await h.screen(sessionId)).toMatch(/got: hello\r?\n> /),
    );
    // A read that began while the reply was at work can still note "working" after an older
    // "yours" was seen, so the Owner's turn counts as noted only once it holds over a few reads.
    await noted(sessionId, "yours");
    await pause(600);
    await noted(sessionId, "yours");
    return { idea, sessionId };
  }

  /** Waits until a read of the Sessions has noted Session `id` running at `turn`. */
  async function noted(id: string, turn: string): Promise<void> {
    await eventually(() => {
      const store = new Store(join(h.root, "data"));
      try {
        expect(store.sessionWatches().get(id)?.seenTurn).toBe(turn);
      } finally {
        store.close();
      }
    });
  }

  async function sessionOf(id: string) {
    const session = (await h.state()).sessions.find((s) => s.id === id);
    if (!session) throw new Error("no such Session");
    return session;
  }

  /** The Session that carried `id` on by itself, once there is one: the newest Session. */
  async function carriedOnFrom(id: string): Promise<string> {
    return eventually(async () => {
      const sessions = (await h.state()).sessions;
      const newest = sessions.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
      expect(newest.id).not.toBe(id);
      expect(newest.carriedOnByItselfAt).not.toBeNull();
      expect((await sessionOf(id)).ending).toEqual({ kind: "closed" });
      return newest.id;
    });
  }

  test("killed at work: it resumes its conversation and is sent the Carry on Prompt", async () => {
    await start();
    const { sessionId } = await talking();
    const first = h.launches()[0];
    await h.send(sessionId, "/work");
    await eventually(async () =>
      expect(await h.screen(sessionId)).toContain("working on it"),
    );
    await noted(sessionId, "working");
    process.kill(first?.pid as number, "SIGKILL");

    const carried = await carriedOnFrom(sessionId);
    const resumed = await eventually(() => {
      const launch = h.launches()[1];
      expect(launch).toBeDefined();
      return launch as NonNullable<typeof launch>;
    });
    expect(resumed.args.slice(0, 2)).toEqual(["--resume", first?.args[1]]);
    await eventually(async () =>
      expect(await h.screen(carried)).toContain(`got: ${CARRY_ON}`),
    );
    expect((await sessionOf(carried)).state).toBe("running");
  });

  test("killed at the Owner's turn: the Carry on Prompt is typed, not sent", async () => {
    await start();
    const { sessionId } = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    const carried = await carriedOnFrom(sessionId);
    const resumed = await eventually(() => {
      const launch = h.launches()[1];
      expect(launch?.pastes).toHaveLength(1);
      return launch as NonNullable<typeof launch>;
    });
    expect(resumed.pastes[0]).toBe(CARRY_ON);
    await pause(500);
    expect(await h.screen(carried)).not.toContain(`got: ${CARRY_ON}`);
  });

  test("the Host restarts: the Session comes back in its conversation", async () => {
    await start();
    const { sessionId } = await talking();
    const first = h.launches()[0];
    await h.restart({ reboot: true });
    await carriedOnFrom(sessionId);
    await eventually(() =>
      expect(h.launches()[1]?.args.slice(0, 2)).toEqual(["--resume", first?.args[1]]),
    );
  });

  test("not after /exit, a close, or with the Switch off", async () => {
    await start();
    const exited = (await talking()).sessionId;
    await h.send(exited, "/exit");
    const closed = (await talking()).sessionId;
    expect((await h.api("DELETE", `/api/sessions/${closed}`)).status).toBeLessThan(300);
    await eventually(async () => expect((await sessionOf(exited)).state).toBe("exited"));
    await pause(1500);
    expect(h.launches()).toHaveLength(2);

    await h.close();
    await start(false);
    const off = (await talking()).sessionId;
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await eventually(async () => expect((await sessionOf(off)).state).toBe("exited"));
    await pause(1500);
    expect(h.launches()).toHaveLength(1);
    expect((await sessionOf(off)).ending?.kind).toBe("exited");
  });

  test("one that keeps stopping is tried three times, then says so", async () => {
    await start();
    let id = (await talking()).sessionId;
    for (let launch = 0; launch < 4; launch++) {
      // Once each has reported its conversation and had the Carry on Prompt typed in.
      const running = await eventually(() => {
        const at = h.launches()[launch];
        expect(at?.pid).toBeDefined();
        if (launch > 0) expect(at?.pastes).toHaveLength(1);
        return at as NonNullable<typeof at>;
      });
      if (launch > 0) id = await carriedOnFrom(id);
      await eventually(async () => expect((await sessionOf(id)).state).toBe("running"));
      process.kill(running.pid as number, "SIGKILL");
    }
    await eventually(async () =>
      expect((await sessionOf(id)).gaveUpCarryingOn).toBe(true),
    );
    await pause(1500);
    expect(h.launches()).toHaveLength(4);
    expect((await sessionOf(id)).ending?.kind).toBe("exited");
  });

  test("one that crashes as soon as it starts is still tried three times", async () => {
    await start();
    const { sessionId } = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    for (let launch = 1; launch < 4; launch++) {
      // Killed the moment it starts, before any read of the Sessions sees it running.
      const started = await eventually(() => {
        const at = h.launches()[launch];
        expect(at?.pid).toBeDefined();
        return at as NonNullable<typeof at>;
      });
      process.kill(started.pid as number, "SIGKILL");
    }
    await eventually(async () => {
      const sessions = (await h.state()).sessions;
      const newest = sessions.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
      expect(newest.id).not.toBe(sessionId);
      expect(newest.gaveUpCarryingOn).toBe(true);
    });
    await pause(1500);
    expect(h.launches()).toHaveLength(4);
  });

  test("not when a Session the Owner opened since runs for the same Idea", async () => {
    // Time enough for the Owner to open another before the first try.
    await start(true, [3000, 3000, 3000]);
    const { idea, sessionId } = await talking();
    process.kill(h.launches()[0]?.pid as number, "SIGKILL");
    await eventually(async () =>
      expect((await sessionOf(sessionId)).state).toBe("exited"),
    );
    const opened = await h.api("POST", `/api/ideas/${idea.id}/sessions`, {
      policy: "fresh",
    });
    expect(opened.status).toBeLessThan(300);
    await pause(4000);
    expect(h.launches()).toHaveLength(2);
    expect((await sessionOf(sessionId)).ending?.kind).toBe("exited");
  });
});
