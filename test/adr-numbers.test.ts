import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "./sources.ts";

/**
 * Two PRs open at once can each take the next free ADR number, and both merge (#483 and #485
 * both took 0055). A number names one decision, so `pnpm check` fails when two files share one,
 * or when a file's heading names another number than its file name.
 */
const ADR = join(ROOT, "docs", "adr");
const records = () => readdirSync(ADR).filter((name) => /^\d{4}-.+\.md$/.test(name));

describe("each ADR number names one decision", () => {
  it("no two ADR files share a number", () => {
    const byNumber = new Map<string, string[]>();
    for (const name of records()) {
      const number = name.slice(0, 4);
      byNumber.set(number, [...(byNumber.get(number) ?? []), name]);
    }
    const shared = [...byNumber.values()].filter((names) => names.length > 1);
    expect(shared).toEqual([]);
  });

  it("each ADR's heading names the number in its file name", () => {
    const off = records().flatMap((name) => {
      const heading = readFileSync(join(ADR, name), "utf8").split("\n", 1)[0] ?? "";
      const number = Number(name.slice(0, 4));
      return heading.startsWith(`# ${number}. `) ? [] : [`${name}: ${heading}`];
    });
    expect(off).toEqual([]);
  });
});
