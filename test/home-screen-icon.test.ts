import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ROOT } from "./sources.ts";

/**
 * Issue 682: iOS takes no SVG for a home screen icon, so Add to Home Screen showed a picture of
 * the page. The app links a 180 px PNG, opaque, since iOS fills a see-through corner with black
 * and rounds the corners itself (k-bench's issue 62).
 */
describe("the home screen icon (issue 682)", () => {
  test("the page links an apple-touch-icon", () => {
    const html = readFileSync(join(ROOT, "web/index.html"), "utf8");
    expect(html).toMatch(
      /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png" \/>/,
    );
  });

  test("the icon is a 180 by 180 PNG with no see-through pixels", () => {
    const png = readFileSync(join(ROOT, "web/public/apple-touch-icon.png"));
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    // The IHDR chunk: width, height, bit depth, then colour type (2 is RGB, no alpha).
    expect(png.readUInt32BE(16)).toBe(180);
    expect(png.readUInt32BE(20)).toBe(180);
    expect(png[25]).toBe(2);
  });
});
