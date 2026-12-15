import { expect, test } from "vitest";
import { Changes } from "../src/server/changes.ts";
import type { HeldSession } from "../src/server/tmux.ts";
import type { ContextReading } from "../src/shared/api.ts";
import { eventually } from "./harness.ts";

/**
 * Ticket 167: every page hears of a Session's new context reading, even when two replies come
 * within one second, whose readings carry the same whole-second time.
 */
test("a new context reading in the same second is still announced", async () => {
  const context = (tokens: number): ContextReading => ({
    usedPercentage: tokens / 1600,
    tokens,
    windowSize: 200_000,
    readAt: 1_000_000,
  });
  const held = (reading: ContextReading): HeldSession => ({
    state: "running",
    attention: null,
    turn: null,
    conversation: "c",
    transcript: "",
    exit: null,
    conversationNotFound: false,
    nudges: 0,
    compactions: 0,
    context: reading,
    plan: null,
    limitedAt: null,
    limitedNudges: null,
    promptTyped: false,
  });
  let current = held(context(16_000));
  const changes = new Changes();
  let announced = 0;
  changes.subscribe(() => announced++);
  changes.watchSessions(async () => new Map([["s", current]]), 10);
  await eventually(() => expect(announced).toBe(1));
  current = held(context(32_000));
  await eventually(() => expect(announced).toBe(2));
  changes.stop();
});
