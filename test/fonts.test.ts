import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");

describe("fonts ship with their licences (ticket 123)", () => {
  it("the Host serves Geist's licence, the same text as the pinned package's", () => {
    const shipped = readFileSync(join(ROOT, "web/public/licences/geist-OFL.txt"), "utf8");
    const pinned = readFileSync(
      join(ROOT, "node_modules/@fontsource-variable/geist/LICENSE"),
      "utf8",
    );
    expect(shipped).toBe(pinned);
  });
});
