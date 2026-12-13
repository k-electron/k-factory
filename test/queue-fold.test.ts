// @vitest-environment jsdom
/// <reference lib="dom" />
import { beforeEach, expect, test, vi } from "vitest";

/**
 * Ticket 518 (#259): on a phone a long Idea queue shows its last five Ideas and folds the rest,
 * and this Device remembers each Workspace's queue open or folded (design language 3.9).
 */

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

const load = () => import("../web/src/queueFold.ts");
const ideas = (count: number) =>
  Array.from({ length: count }, (_, index) => `idea ${index}`);

test("five or fewer queued Ideas all show, and nothing folds", async () => {
  const { foldQueue } = await load();
  expect(foldQueue([])).toEqual({ folded: [], shown: [] });
  expect(foldQueue(ideas(5))).toEqual({ folded: [], shown: ideas(5) });
});

test("past five, the last five in the queue's order show and the older ones fold", async () => {
  const { foldQueue } = await load();
  const all = ideas(20);
  expect(foldQueue(all)).toEqual({ folded: all.slice(0, 15), shown: all.slice(15) });
  expect(foldQueue(ideas(6)).folded).toEqual(["idea 0"]);
});

test("a queue starts folded, and the Device keeps it open across a reload", async () => {
  const fold = await load();
  expect(fold.queueOpen("w1")).toBe(false);
  fold.setQueueOpen("w1", true);
  vi.resetModules();
  const reloaded = await load();
  expect(reloaded.queueOpen("w1")).toBe(true);
  expect(reloaded.queueOpen("w2")).toBe(false);
  reloaded.setQueueOpen("w1", false);
  expect(reloaded.queueOpen("w1")).toBe(false);
});

test("a Workspace that has gone is forgotten", async () => {
  const fold = await load();
  fold.setQueueOpen("w1", true);
  fold.setQueueOpen("w2", true);
  fold.forgetQueueOpenOfMissing(new Set(["w2"]));
  expect(fold.queueOpen("w1")).toBe(false);
  expect(fold.queueOpen("w2")).toBe(true);
});
