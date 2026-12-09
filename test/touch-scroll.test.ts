import { describe, expect, it } from "vitest";
import { glideSpeedAfter } from "../web/src/touchScroll.ts";
import { wheelStep } from "../web/src/wheelReports.ts";

const LINE = 16;
/** The speed (px/ms) below which a glide settles at an even rate: two lines a frame. */
const SETTLE = (2 * LINE) / (1000 / 60);

describe("glideSpeedAfter", () => {
  it("slows a fast glide the way iOS lists do", () => {
    expect(glideSpeedAfter(5, 100, LINE)).toBeCloseTo(5 * 0.9985 ** 100);
  });

  it("keeps the glide's direction", () => {
    expect(glideSpeedAfter(-5, 100, LINE)).toBeCloseTo(-5 * 0.9985 ** 100);
  });

  it("settles a slow glide to a stop at an even rate, over 400 ms", () => {
    const halfway = glideSpeedAfter(SETTLE, 200, LINE);
    expect(halfway).toBeCloseTo(SETTLE / 2);
    expect(glideSpeedAfter(halfway, 200, LINE)).toBe(0);
  });

  it("stops rather than reversing", () => {
    expect(glideSpeedAfter(-SETTLE / 4, 400, LINE)).toBe(0);
  });
});

describe("wheelStep", () => {
  it("turns a mouse wheel's line step into one step its way", () => {
    expect(wheelStep({ deltaY: -3, deltaMode: 1 }, LINE, 0)).toEqual({
      step: -1,
      carry: 0,
    });
  });

  it("turns a mouse wheel's pixel step into one step", () => {
    expect(wheelStep({ deltaY: 100, deltaMode: 0 }, LINE, 0).step).toBe(1);
  });

  it("adds a trackpad's small deltas up until they make a step", () => {
    let carry = 0;
    const steps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const next = wheelStep({ deltaY: 10, deltaMode: 0 }, LINE, carry);
      carry = next.carry;
      steps.push(next.step);
    }
    // 10px of a 16px line, damped to 0.3: a step every few events, never more than one.
    expect(steps.filter((s) => s === 1).length).toBe(1);
    expect(steps.every((s) => s === 0 || s === 1)).toBe(true);
  });
});
