import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { imagesShown } from "./docs-links.ts";
import { ROOT } from "./sources.ts";

/**
 * Ticket 793: the README shows a walkthrough on a phone and on a desktop, each an animated WebP
 * that `pnpm docs:walkthroughs` records from e2e/walkthrough.spec.ts, small enough to load.
 */

/** The largest a walkthrough may be, in bytes. */
const MAX_BYTES = 2 * 1024 * 1024;

const DEVICES = ["phone", "desktop"] as const;

describe("the README's walkthroughs", () => {
  it.each(DEVICES)("the README shows the %s walkthrough", (device) => {
    expect(imagesShown(ROOT, ["README.md"])).toContain(
      `docs/walkthroughs/${device}.webp`,
    );
  });

  it.each(DEVICES)("the %s walkthrough is an animated WebP under 2 MB", (device) => {
    const path = join(ROOT, "docs/walkthroughs", `${device}.webp`);
    const bytes = readFileSync(path);
    expect(bytes.subarray(0, 4).toString("latin1")).toBe("RIFF");
    expect(bytes.subarray(8, 12).toString("latin1")).toBe("WEBP");
    expect(bytes.includes(Buffer.from("ANIM"))).toBe(true);
    expect(statSync(path).size).toBeLessThan(MAX_BYTES);
  });
});
