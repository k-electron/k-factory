import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Session } from "../src/shared/api.ts";
import {
  openSessions,
  STATUS,
  STATUS_ICONS,
  type StatusName,
  statusOf,
  workingTally,
} from "../web/src/status.ts";

/**
 * Ticket 836 (design language 2.2): one set of states, each with one label, one colour role and
 * one mark, and one state for each Session, so a state reads the same on every page.
 */
const GLOSSARY = readFileSync(join(import.meta.dirname, "..", "GLOSSARY.md"), "utf8");

const session = (fields: Partial<Session>): Session =>
  ({
    state: "running",
    finished: false,
    attention: null,
    turn: "yours",
    ending: null,
    ...fields,
  }) as Session;

describe("a Session's one state", () => {
  it("is its ending once it no longer runs: Closed, Exited or Stopped", () => {
    const off = { turn: null, attention: null } as const;
    expect(
      statusOf(session({ ...off, state: "stopped", ending: { kind: "closed" } })),
    ).toBe("closed");
    expect(
      statusOf(
        session({
          ...off,
          state: "exited",
          ending: { kind: "exited", code: 1, signal: null },
        }),
      ),
    ).toBe("exited");
    expect(
      statusOf(session({ ...off, state: "stopped", ending: { kind: "stopped" } })),
    ).toBe("stopped");
    // A Session the state hasn't got yet reads as Stopped, as its History row did.
    expect(statusOf(undefined)).toBe("stopped");
  });

  it("while it runs, ranks Waiting, then the Bell, then Finished, then Working, then Your turn", () => {
    const working = { turn: "working" } as const;
    expect(statusOf(session({ ...working, attention: "waiting", finished: true }))).toBe(
      "waiting",
    );
    expect(statusOf(session({ ...working, attention: "bell", finished: true }))).toBe(
      "bell",
    );
    expect(statusOf(session({ ...working, finished: true }))).toBe("finished");
    expect(statusOf(session(working))).toBe("working");
    expect(statusOf(session({ turn: "yours" }))).toBe("your-turn");
  });
});

/** Each state's term in the glossary, which its label names. */
const TERMS: Record<StatusName, string> = {
  working: "Working",
  "your-turn": "Your turn",
  running: "Running",
  waiting: "Waiting",
  bell: "Bell",
  finished: "Finished",
  exited: "Exited",
  stopped: "Stopped",
  closed: "Closed",
  cleared: "Cleared",
  "no-session": "Session",
  reconnecting: "Reconnecting",
  missing: "Missing Workspace",
  "transcript-missing": "Transcript",
  "transcript-unknown": "Transcript",
};

describe("the set", () => {
  it("names each state by its glossary term", () => {
    for (const [name, { label }] of Object.entries(STATUS)) {
      const term = TERMS[name as StatusName];
      expect(GLOSSARY, term).toContain(`**${term}**:`);
      const head = term.split(" ")[0]?.toLowerCase() ?? "";
      expect(label.toLowerCase(), name).toContain(head);
    }
  });

  it("gives every state that needs the Owner an icon, since a colour never stands alone", () => {
    const attention = Object.values(STATUS).filter(({ role }) => role === "Attention");
    expect(attention.length).toBeGreaterThan(2);
    for (const { label, mark } of attention)
      expect(mark !== null && mark in STATUS_ICONS, label).toBe(true);
  });

  it("marks a Live state with the filled dot and Done with the ringed dot", () => {
    for (const { label, role, mark } of Object.values(STATUS)) {
      if (role === "Live") expect(mark, label).toBe("filled dot");
      if (role === "Done") expect(mark, label).toBe("ringed dot");
    }
  });
});

/**
 * Ticket 839: Home's Sessions tile counts the running Sessions at work, of those not Finished,
 * and says what that means now.
 */
describe("Home's Sessions tile", () => {
  const working = session({ turn: "working" });
  const yours = session({ turn: "yours" });
  const waiting = session({ turn: "working", attention: "waiting" });
  const finished = session({ finished: true });
  const exited = session({ state: "exited", turn: null });

  it("says nothing is at work with no running Session", () => {
    expect(workingTally([exited, finished])).toEqual({
      working: 0,
      of: 0,
      words: "Nothing at work",
      status: "None running",
    });
  });

  it("says all are at work when every one is Working", () => {
    expect(workingTally([working, working, finished])).toEqual({
      working: 2,
      of: 2,
      words: "All at work",
      status: "Working",
    });
  });

  it("counts the rest as the Owner's turn, Waiting included", () => {
    expect(workingTally([working, yours, waiting, exited])).toEqual({
      working: 1,
      of: 3,
      words: "Your turn on 2",
      status: "Working",
    });
  });

  it("says it is the Owner's turn when none is at work (ticket 851)", () => {
    expect(workingTally([yours, waiting])).toMatchObject({
      working: 0,
      status: "Your turn",
    });
  });

  it("gives its landing the same Owner's turns it counts (ticket 852)", () => {
    expect(openSessions([working, yours, waiting, exited, finished]).turns).toEqual([
      yours,
      waiting,
    ]);
  });
});
