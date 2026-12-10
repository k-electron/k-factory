import { createHash } from "node:crypto";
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

/**
 * Monaspace Neon is vendored whole from GitHub's v1.400 release (ticket 125): Fontsource's
 * package is a Latin subset without the box-drawing, block and symbol characters Claude Code
 * draws its screen with. Each file's SHA-256 is that of the release's own.
 */
const MONASPACE = {
  "web/src/fonts/MonaspaceNeon-Regular.woff2":
    "6b6980f24d115e98e96b1a5d06a5a7fe6454de9b216d479a7e6923c0456a5f41",
  "web/src/fonts/MonaspaceNeon-Bold.woff2":
    "37f1c50c462e51d871d52c36b190628e94c379c7157e07e04e1e2f943f07f54f",
  "web/public/licences/monaspace-OFL.txt":
    "0e84e5f7dd6f05e74a00f2fb828ca43e489d954f5509ff0fa439ea18c0d35fe9",
};

describe("the terminal's font is Monaspace Neon 1.400, whole, with its licence", () => {
  for (const [file, sha256] of Object.entries(MONASPACE)) {
    it(`${file} is the release's own`, () => {
      const digest = createHash("sha256")
        .update(readFileSync(join(ROOT, file)))
        .digest("hex");
      expect(digest).toBe(sha256);
    });
  }
});
