import { expect, test } from "vitest";
import { githubStatus, unknownStageWords } from "../web/src/githubStatus.ts";

const MIN = 60_000;
const now = 10_000 * MIN;
const read = (change: {
  syncedAt?: number | null;
  syncError?: string;
  localOnly?: boolean;
}) => githubStatus({ syncedAt: null, syncError: "", localOnly: false, ...change }, now);

test("before its first read the Workspace says it hasn't read GitHub yet", () => {
  expect(read({})).toEqual({ text: "Not read from GitHub yet", kind: "read" });
});

test("a read under a minute ago is just now", () => {
  expect(read({ syncedAt: now - 59_000 })).toEqual({
    text: "Read GitHub just now",
    kind: "read",
  });
});

test("an older read says how long ago, in minutes, then hours, then days", () => {
  expect(read({ syncedAt: now - 5 * MIN }).text).toBe("Read GitHub 5 min ago");
  expect(read({ syncedAt: now - 59 * MIN }).text).toBe("Read GitHub 59 min ago");
  expect(read({ syncedAt: now - 60 * MIN }).text).toBe("Read GitHub 1 h ago");
  expect(read({ syncedAt: now - 47 * 60 * MIN }).text).toBe("Read GitHub 47 h ago");
  expect(read({ syncedAt: now - 48 * 60 * MIN }).text).toBe("Read GitHub 2 days ago");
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

test("with no GitHub repo the Workspace says its state stays on your Mac", () => {
  expect(read({ localOnly: true, syncError: "no git remotes found" })).toEqual({
    text: "No GitHub repo: this Workspace's state stays on your Mac",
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
