import { afterEach, describe, expect, test } from "vitest";
import type { HeldSession } from "../src/server/tmux.ts";
import { TranscriptWatches } from "../src/server/transcript-watch.ts";
import { eventually, pause } from "./harness.ts";

/**
 * Ticket 143: what the server follows while a Device reads a Session. The file watch is
 * stood in for, so these show what the Session's hooks and its reported path add to it.
 */
const CONVERSATION = "0b7c4a52-6c1e-4f43-9a52-1f1b5e0c2d3a";
const OTHER = "6f2d0c1e-3a4b-4c5d-8e6f-7a8b9c0d1e2f";
const fileOf = (conversation: string) => `/made-up/projects/${conversation}.jsonl`;

function held(
  id: string,
  { conversation = CONVERSATION, nudges = 0 } = {},
): ReadonlyMap<string, HeldSession> {
  return new Map([
    [
      id,
      {
        state: "running",
        attention: null,
        turn: null,
        conversation,
        transcript: fileOf(conversation),
        nudges,
        compactions: 0,
        exit: null,
        conversationNotFound: false,
        context: null,
        plan: null,
        limitedAt: null,
        limitedNudges: null,
        promptTyped: false,
      },
    ],
  ]);
}

let watches: TranscriptWatches | undefined;
afterEach(() => watches?.stop());

/** Watches whose file watch never fires, recording what they announce and what they watch. */
function start() {
  const announced: string[] = [];
  const watching: string[] = [];
  const fires = new Map<string, () => void>();
  watches = new TranscriptWatches({
    announce: (id) => announced.push(id),
    locate: async () => fileOf(CONVERSATION),
    watchFile: (path, onChange) => {
      watching.push(path);
      fires.set(path, onChange);
      return () => watching.splice(watching.indexOf(path), 1);
    },
  });
  return { watches, announced, watching, fires };
}

describe("following a Session's Transcript", () => {
  test("watches the reported file while some Device reads, and stops after the last", async () => {
    const { watches, watching } = start();
    const first = watches.follow("s1");
    const second = watches.follow("s1");
    await eventually(() => expect(watching).toEqual([fileOf(CONVERSATION)]));
    first();
    expect(watching).toEqual([fileOf(CONVERSATION)]);
    second();
    expect(watching).toEqual([]);
  });

  test("announces each change the file watch sees, a burst as one", async () => {
    const { watches, announced, fires } = start();
    watches.follow("s1");
    await eventually(() => expect(fires.has(fileOf(CONVERSATION))).toBe(true));
    await pause(100);
    announced.length = 0;
    const fire = fires.get(fileOf(CONVERSATION));
    fire?.();
    fire?.();
    fire?.();
    await eventually(() => expect(announced).toEqual(["s1"]));
    await pause(200);
    expect(announced).toEqual(["s1"]);
  });

  test("announces a nudge from the Session's hooks, even when the file watch saw nothing", async () => {
    const { watches, announced } = start();
    watches.follow("s1");
    watches.seen(held("s1", { nudges: 3 }));
    await pause(100);
    announced.length = 0;
    watches.seen(held("s1", { nudges: 3 }));
    await pause(100);
    expect(announced).toEqual([]);
    watches.seen(held("s1", { nudges: 4 }));
    await eventually(() => expect(announced).toEqual(["s1"]));
  });

  test("moves to a new conversation's file and announces it", async () => {
    const { watches, announced, watching } = start();
    watches.follow("s1");
    await eventually(() => expect(watching).toEqual([fileOf(CONVERSATION)]));
    await pause(100);
    announced.length = 0;
    watches.seen(held("s1", { conversation: OTHER }));
    expect(watching).toEqual([fileOf(OTHER)]);
    await eventually(() => expect(announced).toEqual(["s1"]));
  });

  test("ignores Sessions no Device reads", async () => {
    const { watches, announced, watching } = start();
    watches.seen(held("s1", { nudges: 1 }));
    watches.seen(held("s1", { nudges: 2, conversation: OTHER }));
    await pause(100);
    expect(announced).toEqual([]);
    expect(watching).toEqual([]);
  });
});
