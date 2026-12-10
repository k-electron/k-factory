/**
 * The mode the web UI shows in, light or dark: the Device's own, followed while a page is open
 * (ticket 123). `web/index.html` applies it once before the page draws, so the first frame is
 * already right; this keeps it right afterwards and matches the browser's own bars.
 */

export type Mode = "light" | "dark";

const DARK = "(prefers-color-scheme: dark)";

/** Fired on `window` after the mode changes, for what draws its own colours (the terminal). */
export const MODE_CHANGED = "kf-mode";

function apply(mode: Mode) {
  const root = document.documentElement;
  const changed = root.classList.contains("dark") !== (mode === "dark");
  root.classList.toggle("dark", mode === "dark");
  // The browser's own bars take the page's background.
  const background = getComputedStyle(root).getPropertyValue("--background").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
  if (changed) window.dispatchEvent(new Event(MODE_CHANGED));
}

/** Shows the Device's mode now and whenever it switches; returns a stop. */
export function followDeviceMode(): () => void {
  const query = window.matchMedia(DARK);
  const update = () => apply(query.matches ? "dark" : "light");
  update();
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
