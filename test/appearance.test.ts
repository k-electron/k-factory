// @vitest-environment jsdom
/// <reference lib="dom" />
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  APPEARANCE_KEY,
  COLOR_SCHEME_CHANGED,
  chooseAppearance,
  followAppearance,
  storedAppearance,
} from "../web/src/appearance.ts";

/**
 * The Appearance a Device shows k-factory in (ticket 123): following the Device's own colour
 * scheme, or the Owner's choice of light or dark, kept on the Device.
 */

/** Primer's page background in each colour scheme, as the stylesheet gives it. */
const BACKGROUND = { light: "#ffffff", dark: "#0d1117" };

/** A Device whose colour scheme the test switches, as a phone does at sunset. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query === "(prefers-color-scheme: dark)" && dark;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  return {
    switchTo(scheme: "light" | "dark") {
      dark = scheme === "dark";
      for (const listener of listeners) listener();
    },
  };
}

/** What the browser's own bars show: the theme-color the page sets. */
function bars(): string | null | undefined {
  return document.querySelector('meta[name="theme-color"]')?.getAttribute("content");
}

let stop: () => void = () => {};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  document.head.innerHTML = `
    <meta name="theme-color" content="">
    <style>
      :root { --background: ${BACKGROUND.light}; }
      .dark { --background: ${BACKGROUND.dark}; }
    </style>`;
});

afterEach(() => stop());

describe("following the Device", () => {
  it("shows the Device's colour scheme when nothing is stored", () => {
    fakeDevice(true);
    stop = followAppearance();
    expect(storedAppearance()).toBe("system");
    expect(bars()).toBe(BACKGROUND.dark);
  });

  it("switches when the Device switches, and says so once", () => {
    const device = fakeDevice(false);
    stop = followAppearance();
    expect(bars()).toBe(BACKGROUND.light);
    let told = 0;
    window.addEventListener(COLOR_SCHEME_CHANGED, () => told++);
    device.switchTo("dark");
    expect(bars()).toBe(BACKGROUND.dark);
    device.switchTo("dark");
    expect(told).toBe(1);
  });
});

describe("the Owner's choice", () => {
  it("light or dark overrides the Device, and the Device switching changes nothing", () => {
    const device = fakeDevice(true);
    stop = followAppearance();
    chooseAppearance("light");
    expect(bars()).toBe(BACKGROUND.light);
    device.switchTo("light");
    device.switchTo("dark");
    expect(bars()).toBe(BACKGROUND.light);
    chooseAppearance("dark");
    expect(bars()).toBe(BACKGROUND.dark);
  });

  it("is kept on the Device and applied when a page opens", () => {
    fakeDevice(false);
    chooseAppearance("dark");
    expect(storedAppearance()).toBe("dark");
    document.documentElement.className = "";
    stop = followAppearance();
    expect(bars()).toBe(BACKGROUND.dark);
  });

  it("going back to following the Device follows it again", () => {
    const device = fakeDevice(false);
    stop = followAppearance();
    chooseAppearance("dark");
    chooseAppearance("system");
    expect(storedAppearance()).toBe("system");
    expect(bars()).toBe(BACKGROUND.light);
    device.switchTo("dark");
    expect(bars()).toBe(BACKGROUND.dark);
  });

  it("an unknown stored value falls back to following the Device", () => {
    fakeDevice(true);
    localStorage.setItem(APPEARANCE_KEY, "sepia");
    expect(storedAppearance()).toBe("system");
    stop = followAppearance();
    expect(bars()).toBe(BACKGROUND.dark);
  });
});
