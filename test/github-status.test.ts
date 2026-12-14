import { expect, test } from "vitest";
import type { Idea, NotApplied } from "../src/shared/api.ts";
import {
  githubStatus,
  notAppliedByWorkspace,
  notAppliedCountWords,
  notAppliedLine,
  unknownStageWords,
} from "../web/src/githubStatus.ts";

const MIN = 60_000;
const now = 10_000 * MIN;
const read = (change: {
  syncedAt?: number | null;
  syncError?: string;
  localOnly?: boolean;
}) =>
  githubStatus(
    { syncedAt: null, syncError: "", localOnly: false, issuesUrl: "", ...change },
    now,
  );

test("before its first read the Workspace says it hasn't read GitHub yet", () => {
  expect(read({})).toEqual({ text: "Not read from GitHub yet", kind: "read" });
});

test("a read under a minute ago is just now", () => {
  expect(read({ syncedAt: now - 59_000 })).toEqual({
    text: "Read GitHub just now",
    kind: "read",
  });
});

test("an older read says how long ago within a day, then the date and time (ticket 184)", () => {
  expect(read({ syncedAt: now - 5 * MIN }).text).toBe("Read GitHub 5 min ago");
  expect(read({ syncedAt: now - 59 * MIN }).text).toBe("Read GitHub 59 min ago");
  expect(read({ syncedAt: now - 60 * MIN }).text).toBe("Read GitHub 1 h ago");
  expect(read({ syncedAt: now - 23 * 60 * MIN }).text).toBe("Read GitHub 23 h ago");
  // Local times, so the words don't depend on the runner's time zone.
  const today = new Date(2026, 11, 13, 9, 30).getTime();
  const at = new Date(2026, 11, 11, 18, 5).getTime();
  expect(
    githubStatus({ syncedAt: at, syncError: "", localOnly: false, issuesUrl: "" }, today)
      .text,
  ).toBe("Read GitHub 11 Dec, 18:05");
});

test("a failed read says why, and when the last good one was", () => {
  expect(read({ syncError: "gh couldn't log in" })).toEqual({
    text: "Couldn't read GitHub: gh couldn't log in",
    kind: "trouble",
  });
  expect(read({ syncedAt: now - 3 * MIN, syncError: "rate limited" })).toEqual({
    text: "Couldn't read GitHub: rate limited. Last read 3 min ago",
    kind: "trouble",
  });
});

test("with no GitHub repo the Workspace says its state stays on the Host", () => {
  expect(read({ localOnly: true, syncError: "no git remotes found" })).toEqual({
    text: "No GitHub repo: this Workspace's state stays on the Host",
    kind: "local",
  });
});

test("an Issue with more than one stage label leaves its Idea where it is, and says why", () => {
  expect(unknownStageWords("stage:polish")).toBe(
    "Its Issue's label stage:polish names no Stage, so it waits in the Idea queue",
  );
  expect(unknownStageWords("stage:grill,stage:spec")).toBe(
    "Its Issue has more than one stage: label (stage:grill, stage:spec), so the Idea stays where it is",
  );
});

/** Ticket 364 (Storyboard 13, step 1): a change GitHub overruled shows beyond its chip. */
const idea = (id: string, title: string, workspaceId: string, notApplied: NotApplied[]) =>
  ({ id, title, workspaceId, notApplied }) as unknown as Idea;
const notes: NotApplied = { field: "notes", board: "Follow the system setting" };
const title: NotApplied = { field: "title", board: "Night mode" };

test("with nothing GitHub overruled, the board's line has nothing to say about it (ticket 364)", () => {
  expect(notAppliedLine([idea("dark", "Dark mode", "alpha", [])])).toBeNull();
});

test("one change GitHub overruled names its Idea (ticket 364)", () => {
  const dark = idea("dark", "Dark mode", "alpha", [notes]);
  expect(notAppliedLine([idea("share", "Share sheet", "alpha", []), dark])).toEqual({
    words: "A change wasn't applied:",
    idea: dark,
  });
});

test("two changes are counted, and the first Idea is named (ticket 364)", () => {
  const share = idea("share", "Share sheet", "alpha", [title]);
  const dark = idea("dark", "Dark mode", "alpha", [notes]);
  expect(notAppliedLine([share, dark])).toEqual({
    words: "2 changes weren't applied:",
    idea: share,
  });
  // Two fields of one Idea are two changes.
  expect(
    notAppliedLine([idea("dark", "Dark mode", "alpha", [notes, title])])?.words,
  ).toBe("2 changes weren't applied:");
});

test("Home's Workspace card counts each Workspace's changes, in the line's words (ticket 364)", () => {
  const byWorkspace = notAppliedByWorkspace([
    idea("share", "Share sheet", "alpha", [title]),
    idea("dark", "Dark mode", "alpha", [notes]),
    idea("digest", "Digest", "beta", [notes]),
    idea("tour", "Tour", "gamma", []),
  ]);
  expect(Object.fromEntries(byWorkspace)).toEqual({ alpha: 2, beta: 1 });
  expect(notAppliedCountWords(1)).toBe("A change wasn't applied");
  expect(notAppliedCountWords(2)).toBe("2 changes weren't applied");
});
