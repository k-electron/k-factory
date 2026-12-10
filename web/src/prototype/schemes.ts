/**
 * PROTOTYPE (#78), throwaway: which theme candidate is showing, and the terminal look that goes
 * with it. The question: which theme and motion style should k-factory use?
 */
import type { ITheme } from "@xterm/xterm";
import looks from "./terminalThemes.json";

export const SCHEMES = [
  { key: "today", name: "Today" },
  { key: "primer", name: "A. Primer" },
  { key: "catppuccin", name: "B. Catppuccin" },
  { key: "rose-pine", name: "C. Rosé Pine" },
  { key: "flexoki", name: "D. Flexoki" },
] as const;
export type SchemeKey = (typeof SCHEMES)[number]["key"];
export type Mode = "light" | "dark";

const MONO: Record<SchemeKey, string> = {
  today: '"JetBrains Mono"',
  primer: '"Monaspace Neon"',
  catppuccin: '"JetBrains Mono Full"',
  "rose-pine": '"Geist Mono Variable"',
  flexoki: '"IBM Plex Mono"',
};
const FALLBACK = "ui-monospace, Menlo, monospace";
const STORE = "kf-prototype-scheme";

export function readScheme(): { scheme: SchemeKey; mode: Mode } {
  const raw =
    new URLSearchParams(window.location.search).get("scheme") ??
    localStorage.getItem(STORE) ??
    "today-dark";
  const mode: Mode = raw.endsWith("-light") ? "light" : "dark";
  const key = raw.replace(/-(light|dark)$/, "");
  const scheme = SCHEMES.some((s) => s.key === key) ? (key as SchemeKey) : "today";
  return { scheme, mode: scheme === "today" ? "dark" : mode };
}

export function applyScheme(scheme: SchemeKey, mode: Mode) {
  const html = document.documentElement;
  if (scheme === "today") delete html.dataset.scheme;
  else html.dataset.scheme = scheme;
  html.classList.toggle("dark", mode === "dark");
  const value = `${scheme}-${mode}`;
  localStorage.setItem(STORE, value);
  // Today's look leaves the address alone, so the app behaves as on main.
  const url = new URL(window.location.href);
  if (scheme !== "today" || url.searchParams.has("scheme")) {
    url.searchParams.set("scheme", value);
    window.history.replaceState(window.history.state, "", url);
  }
  const background = getComputedStyle(html).getPropertyValue("--background").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
  window.dispatchEvent(new Event("kf-scheme"));
}

/** The xterm.js theme and font for what is showing: today's has only two colours. */
export function terminalLook(): { theme: ITheme; family: string; probe: string } {
  const { scheme, mode } = readScheme();
  const mono = MONO[scheme];
  const style = getComputedStyle(document.documentElement);
  const theme: ITheme =
    scheme === "today"
      ? {
          background: style.getPropertyValue("--background").trim(),
          foreground: style.getPropertyValue("--foreground").trim(),
        }
      : ((looks as Record<string, Record<Mode, ITheme>>)[scheme]?.[mode] ?? {});
  return { theme, family: `${mono}, ${FALLBACK}`, probe: `13px ${mono}` };
}
