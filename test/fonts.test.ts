import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");

/** Each font the web UI ships: its served licence, and the pinned package it comes from. */
const FONTS = [
  { name: "Geist", licence: "geist-OFL.txt", from: "@fontsource-variable/geist" }, // ticket 123
  {
    name: "Monaspace Neon",
    licence: "monaspace-OFL.txt",
    from: "@fontsource/monaspace-neon",
  }, // ticket 125
];

describe("fonts ship with their licences", () => {
  for (const { name, licence, from } of FONTS) {
    it(`the Host serves ${name}'s licence, the same text as the pinned package's`, () => {
      const shipped = readFileSync(join(ROOT, "web/public/licences", licence), "utf8");
      const pinned = readFileSync(join(ROOT, "node_modules", from, "LICENSE"), "utf8");
      expect(shipped).toBe(pinned);
    });
  }
});
