import { describe, expect, it } from "vitest";
import { turnSawHold } from "../e2e/held.ts";

/** A clock that ticks 0.01 ms a read and jumps 150 ms, as a hold off the CPU does, at read `at`. */
function heldAt(at: number): () => number {
  let reads = 0;
  let now = 0;
  return () => {
    reads++;
    now += reads === at ? 150 : 0.01;
    return now;
  };
}

describe("a turn of the long-frame checks' task (issue 620)", () => {
  it("sees a hold wherever in the turn the runner lands it", () => {
    // A 20 ms turn of 0.01 ms reads holds about 2,000 reads; a hold at any of them is seen.
    const missed = Array.from({ length: 1999 }, (_, i) => i + 2).filter(
      (at) => !turnSawHold(heldAt(at), 20),
    );
    expect(missed).toEqual([]);
  });

  it("sees no hold when the runner leaves it on the CPU", () => {
    expect(turnSawHold(heldAt(Number.POSITIVE_INFINITY), 20)).toBe(false);
  });
});
