/**
 * The Appearance a Device shows k-factory in (ticket 123): its own colour scheme, followed while a
 * page is open, unless the Owner chose light or dark on it. The choice is kept in this Device's
 * storage and never reaches the Host. `web/index.html` applies it once before the page draws, so
 * the first frame is already right; this keeps it right afterwards. A switch afterwards, the
 * Owner's or the Device's, cross-fades the whole page and the terminal together as one View
 * Transition (ticket 192, design language 1.6 rule 6).
 */
import { crossFadePage } from "./pageTransition.ts";

export type Appearance = "system" | "light" | "dark";

/** What each Appearance is called on screen, in the order Settings offers them. */
export const APPEARANCE_LABELS: Record<Appearance, string> = {
  system: "Follow the phone",
  light: "Light",
  dark: "Dark",
};

export function isAppearance(value: unknown): value is Appearance {
  return typeof value === "string" && Object.hasOwn(APPEARANCE_LABELS, value);
}
export type ColorScheme = "light" | "dark";

/** Where the Owner's choice is kept; `web/index.html` reads the same key. */
export const APPEARANCE_KEY = "k-factory.appearance";

/** Fired on `window` once each time the colour scheme shown changes, for what draws its own colours. */
export const COLOR_SCHEME_CHANGED = "kf-color-scheme";

const DEVICE_DARK = "(prefers-color-scheme: dark)";

/** The Owner's choice on this Device; anything unknown, or nothing, follows the Device. */
export function storedAppearance(): Appearance {
  try {
    const stored = localStorage.getItem(APPEARANCE_KEY);
    return isAppearance(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function colorScheme(): ColorScheme {
  const choice = storedAppearance();
  if (choice !== "system") return choice;
  return window.matchMedia(DEVICE_DARK).matches ? "dark" : "light";
}

function show() {
  const root = document.documentElement;
  const dark = colorScheme() === "dark";
  const changed = root.classList.contains("dark") !== dark;
  root.classList.toggle("dark", dark);
  // The browser's own bars take the page's background.
  const background = getComputedStyle(root).getPropertyValue("--background").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
  if (changed) window.dispatchEvent(new Event(COLOR_SCHEME_CHANGED));
}

/**
 * Keeps the Owner's choice on this Device and cross-fades to it, with `alongside`, such as the
 * control's own state, changed in the same frame.
 */
export function chooseAppearance(choice: Appearance, alongside?: () => void): void {
  try {
    if (choice === "system") localStorage.removeItem(APPEARANCE_KEY);
    else localStorage.setItem(APPEARANCE_KEY, choice);
  } catch {
    // Storage unavailable: the choice just doesn't survive a reload.
  }
  crossFadePage(() => {
    show();
    alongside?.();
  });
}

/** Shows the Appearance now and whenever the Device switches; returns a stop. */
export function followAppearance(): () => void {
  const device = window.matchMedia(DEVICE_DARK);
  show();
  const switched = () => crossFadePage(show);
  device.addEventListener("change", switched);
  return () => device.removeEventListener("change", switched);
}
