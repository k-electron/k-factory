import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  CARRY_ON_AFTER_LIMIT,
  carriesOnAfterLimit,
  limitHasReset,
} from "../src/server/carry-on-after-limit.ts";
import type { HeldSession } from "../src/server/tmux.ts";
import type { AppState, Idea, PlanUsage, Workspace } from "../src/shared/api.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

/**
 * Ticket 656: once the plan's limit resets, a Session the limit stopped, with nothing sent to it
 * since, is sent "The plan's limit has reset. Carry on where you stopped." once.
 */

const NOW = 1_800_000_000_000;

function plan(over: Partial<PlanUsage> = {}): PlanUsage {
  return { fiveHour: null, sevenDay: null, readAt: NOW - 60_000, limited: null, ...over };
}

function held(over: Partial<HeldSession> = {}): HeldSession {
  return {
    state: "running",
    attention: null,
    turn: "yours",
    conversation: "",
    transcript: "",
    exit: null,
    conversationNotFound: false,
    nudges: 4,
    compactions: 0,
    context: null,
    plan: null,
    limitedAt: NOW - 3_600_000,
    limitedNudges: 4,
    promptTyped: false,
    ...over,
  };
}

describe("the limit has reset", () => {
  test("once its known reset has passed", () => {
    expect(limitHasReset({ at: NOW - 10, until: NOW - 1 }, plan(), NOW)).toBe(true);
    expect(limitHasReset({ at: NOW - 10, until: NOW + 1 }, plan(), NOW)).toBe(false);
  });

  test("never with no known reset, or no limit at all", () => {
    expect(limitHasReset({ at: NOW - 10, until: null }, plan(), NOW)).toBe(false);
    expect(limitHasReset(null, plan(), NOW)).toBe(false);
  });

  test("not while a window still standing is full", () => {
    const full = { usedPercentage: 100, resetsAt: NOW + 3_600_000 };
    expect(
      limitHasReset({ at: NOW - 10, until: NOW - 1 }, plan({ sevenDay: full }), NOW),
    ).toBe(false);
    // A full window whose own reset has passed is gone, as Claude Code drops it.
    const past = { usedPercentage: 100, resetsAt: NOW - 1 };
    expect(
      limitHasReset({ at: NOW - 10, until: NOW - 1 }, plan({ fiveHour: past }), NOW),
    ).toBe(true);
  });
});

describe("which Sessions carry on", () => {
  test("a running Session whose last turn ended on the limit, not yet answered", () => {
    expect(carriesOnAfterLimit(held(), null)).toBe(true);
  });

  test("not one sent something after its stop, which nudged", () => {
    // However soon after the stop, even in the same second.
    expect(carriesOnAfterLimit(held({ nudges: 5 }), null)).toBe(false);
  });

  test("not one launched before k-factory noted its nudges at a stop", () => {
    expect(carriesOnAfterLimit(held({ limitedNudges: null }), null)).toBe(false);
  });

  test("not one that never stopped on the limit, or whose stop is answered", () => {
    expect(carriesOnAfterLimit(held({ limitedAt: null }), null)).toBe(false);
    expect(carriesOnAfterLimit(held(), NOW - 3_600_000)).toBe(false);
    // A newer stop is answered again.
    expect(carriesOnAfterLimit(held(), NOW - 7_200_000)).toBe(true);
  });

  test("not one at work, Waiting or exited", () => {
    expect(carriesOnAfterLimit(held({ turn: "working" }), null)).toBe(false);
    expect(carriesOnAfterLimit(held({ attention: "waiting" }), null)).toBe(false);
    expect(carriesOnAfterLimit(held({ state: "exited", turn: null }), null)).toBe(false);
  });

  test("its words are the ticket's", () => {
    expect(CARRY_ON_AFTER_LIMIT).toBe(
      "The plan's limit has reset. Carry on where you stopped.",
    );
  });
});

describe("a real Session the limit stopped", () => {
  let h: Harness;
  let workspace: Workspace;
  beforeEach(async () => {
    h = await startHarness();
    workspace = (await h.api<Workspace>("POST", "/api/workspaces", { folder: h.project }))
      .body;
  });
  afterEach(async () => {
    await h.close();
  });

  async function openSession(): Promise<string> {
    const idea = (
      await h.api<Idea>("POST", `/api/workspaces/${workspace.id}/ideas`, { title: "T" })
    ).body;
    const grill = (await h.state()).stages[0];
    const { sessionId } = (
      await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea.id}/moves`, {
        to: grill?.id,
      })
    ).body;
    await eventually(async () => expect(await h.screen(sessionId)).toContain("/grill"));
    return sessionId;
  }

  async function reply(sessionId: string, line: string): Promise<void> {
    await h.send(sessionId, line);
    await eventually(async () =>
      expect(await h.screen(sessionId)).toContain(`got: ${line}`),
    );
  }

  /** Stops Session `id` on the limit, whose five-hour window resets in `seconds`. */
  async function stopOnTheLimit(id: string, seconds: number): Promise<number> {
    const resetsAt = Math.floor(Date.now() / 1000) + seconds;
    writeFileSync(
      join(h.root, "claude-log", "rate-limits.json"),
      JSON.stringify({
        five_hour: { used_percentage: 100, resets_at: resetsAt },
        seven_day: { used_percentage: 50, resets_at: resetsAt + 86_400 },
      }),
    );
    await reply(id, "hello");
    await reply(id, "/rate-limit");
    await eventually(async () =>
      expect((await h.state()).plan.limited).toEqual({ until: resetsAt * 1000 }),
    );
    return resetsAt * 1000;
  }

  const carried = (screen: string) =>
    screen.split(`got: ${CARRY_ON_AFTER_LIMIT}`).length - 1;

  const sessionOf = async (id: string) =>
    (await h.state()).sessions.find((session) => session.id === id);

  test("is sent the message once the limit resets, once, and says so", async () => {
    const id = await openSession();
    const until = await stopOnTheLimit(id, 3);
    expect(carried(await h.screen(id))).toBe(0);
    expect((await sessionOf(id))?.carriedOnAfterLimitAt).toBeNull();

    await eventually(async () => expect(carried(await h.screen(id))).toBe(1), 8000);
    const at = (await sessionOf(id))?.carriedOnAfterLimitAt ?? 0;
    expect(at).toBeGreaterThanOrEqual(until);
    await pause(1000);
    expect(carried(await h.screen(id))).toBe(1);

    // It stays said across a restart, and isn't sent again.
    await h.restart();
    expect((await sessionOf(id))?.carriedOnAfterLimitAt).toBe(at);
    await pause(600);
    expect(carried(await h.screen(id))).toBe(1);
  });

  test("is left alone once the Owner sent it something after the stop", async () => {
    const id = await openSession();
    const until = await stopOnTheLimit(id, 3);
    await reply(id, "are you there?");
    await pause(until - Date.now() + 1500);
    expect(carried(await h.screen(id))).toBe(0);
    expect((await sessionOf(id))?.carriedOnAfterLimitAt).toBeNull();
  });

  test("is left alone once a Move typed its Stage's Prompt into it after the stop", async () => {
    // A Stage's Prompt is never sent (ADR 0006): the message would send it with itself.
    const id = await openSession();
    const until = await stopOnTheLimit(id, 3);
    const idea = (await sessionOf(id))?.ideaId;
    const spec = (await h.state()).stages.find((stage) => stage.name === "Spec");
    const moved = await h.api<{ sessionId: string }>("POST", `/api/ideas/${idea}/moves`, {
      to: spec?.id,
    });
    expect(moved.body.sessionId).toBe(id);
    await eventually(async () => expect(await h.screen(id)).toContain("/to-spec"));
    await pause(until - Date.now() + 1500);
    expect(carried(await h.screen(id))).toBe(0);
    expect((await sessionOf(id))?.carriedOnAfterLimitAt).toBeNull();
  });

  test("is left alone with the Switch off", async () => {
    expect((await h.state()).settings).toEqual({
      carryOnAfterLimit: true,
      carryOnAfterStop: false,
    });
    const off = await h.api<AppState["settings"]>("PUT", "/api/settings", {
      carryOnAfterLimit: false,
    });
    expect(off.status).toBe(200);
    expect((await h.state()).settings).toEqual({
      carryOnAfterLimit: false,
      carryOnAfterStop: false,
    });

    const id = await openSession();
    const until = await stopOnTheLimit(id, 3);
    await pause(until - Date.now() + 1500);
    expect(carried(await h.screen(id))).toBe(0);

    // The Switch holds across a restart.
    await h.restart();
    expect((await h.state()).settings).toEqual({
      carryOnAfterLimit: false,
      carryOnAfterStop: false,
    });
  });

  test("the Switch takes only true or false", async () => {
    const wrong = await h.api("PUT", "/api/settings", { carryOnAfterLimit: "yes" });
    expect(wrong.status).toBe(400);
  });
});
