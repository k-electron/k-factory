import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { TAP_TARGET, tapLength } from "../e2e/tap.ts";
import { ROOT, sourceFiles } from "./sources.ts";

/**
 * Ticket 612: a control's 44 px tap target is measured to a hundredth of a pixel. A box placed by
 * a transform reads 43.99997 px on a phone's 2.625 pixel ratio from float rounding alone, which
 * failed the Answer chip's check in CI twice; a control a hundredth of a pixel short still fails.
 */
describe("the tap target's measure (ticket 612)", () => {
  test("the target is 44 px, as the design language's Target row says", () => {
    expect(TAP_TARGET).toBe(44);
  });

  test("float dust from a transform reads as the length it rounds to", () => {
    expect(tapLength(43.999969482421875)).toBe(44);
    expect(tapLength(44.000030517578125)).toBe(44);
    expect(tapLength(48)).toBe(48);
  });

  test("a control a hundredth of a pixel short, or more, still reads short", () => {
    expect(tapLength(43.99)).toBeLessThan(TAP_TARGET);
    expect(tapLength(43.9)).toBeLessThan(TAP_TARGET);
    expect(tapLength(36)).toBeLessThan(TAP_TARGET);
  });

  test("a control that isn't on screen has no box, and reads as nothing", () => {
    expect(tapLength(undefined)).toBe(0);
  });

  test("no browser spec compares a measured length with a bare 44", () => {
    const specs = sourceFiles(join(ROOT, "e2e"), /\.ts$/);
    const bare = specs.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          /toBeGreaterThanOrEqual\(\s*44\s*\)/.test(line)
            ? [`${relative(ROOT, file)}:${index + 1}`]
            : [],
        ),
    );
    expect(bare).toEqual([]);
  });
});
