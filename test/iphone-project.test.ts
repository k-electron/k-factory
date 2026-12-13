import { describe, expect, test, vi } from "vitest";
import { chromiumOnly } from "../e2e/engines.ts";

/**
 * Ticket 391: the phone specs and the Storyboard walks run in WebKit on an iPhone too, and a
 * test that WebKit can't run is tagged with its reason and left out there.
 */
describe("the iPhone project (ticket 391)", () => {
  async function projects() {
    vi.stubEnv("CI", "1");
    const config = (await import("../playwright.config.ts")).default;
    vi.unstubAllEnvs();
    return config.projects ?? [];
  }
  const matches = (pattern: unknown, path: string) =>
    [pattern].flat().some((each) => each instanceof RegExp && each.test(path));

  test("it runs every phone spec and every walk in WebKit, and no desktop-shaped spec", async () => {
    const all = await projects();
    expect(all.map((project) => project.name)).toEqual(["phone", "desktop", "iphone"]);
    const iphone = all.find((project) => project.name === "iphone");
    expect(iphone?.use?.defaultBrowserType).toBe("webkit");
    expect(iphone?.use?.viewport?.width).toBe(390);
    for (const spec of [
      "e2e/sheet-swipe-phone.spec.ts",
      "e2e/storyboard-01-catch-up.spec.ts",
    ])
      expect(matches(iphone?.testMatch, `/repo/${spec}`), spec).toBe(true);
    expect(matches(iphone?.testMatch, "/repo/e2e/drag.spec.ts")).toBe(false);
  });

  test("a test tagged Chromium-only, with its reason, is left out of WebKit", async () => {
    const iphone = (await projects()).find((project) => project.name === "iphone");
    const tagged = chromiumOnly("touch is driven through Chrome's DevTools protocol");
    expect(tagged).toEqual({
      tag: "@chromium-only",
      annotation: {
        type: "chromium-only",
        description: "touch is driven through Chrome's DevTools protocol",
      },
    });
    expect(matches(iphone?.grepInvert, `a flick scrolls ${tagged.tag}`)).toBe(true);
    expect(matches(iphone?.grepInvert, "a flick scrolls")).toBe(false);
    expect(() => chromiumOnly(" ")).toThrow("a Chromium-only test says why");
  });
});
