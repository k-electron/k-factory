/** PROTOTYPE (#78), throwaway: the floating bar that flips between theme candidates. */
import { ChevronLeft, ChevronRight, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { applyScheme, readScheme, SCHEMES } from "./schemes";

export function SchemeSwitcher() {
  const [{ scheme, mode }, setShown] = useState(readScheme);
  const index = SCHEMES.findIndex((s) => s.key === scheme);
  const go = (step: number) => {
    const next = (SCHEMES[(index + step + SCHEMES.length) % SCHEMES.length] ?? SCHEMES[0])
      .key;
    const nextMode = next === "today" ? "dark" : mode;
    applyScheme(next, nextMode);
    setShown({ scheme: next, mode: nextMode });
  };
  const flip = () => {
    if (scheme === "today") return;
    const nextMode = mode === "dark" ? "light" : "dark";
    applyScheme(scheme, nextMode);
    setShown({ scheme, mode: nextMode });
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable], .xterm")) return;
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const label = `${SCHEMES[index]?.name}${scheme === "today" ? "" : mode === "dark" ? " · dark" : " · light"}`;
  return (
    <nav
      aria-label="Theme prototype"
      className="proto-switcher fixed top-2 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-1 rounded-full bg-[oklch(0.15_0_0)] px-1 py-1 text-[oklch(0.98_0_0)] text-xs shadow-lg ring-1 ring-[oklch(1_0_0/30%)]"
    >
      <button
        type="button"
        aria-label="Previous theme"
        className="rounded-full p-1.5"
        onClick={() => go(-1)}
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-36 text-center font-medium" aria-live="polite">
        {label}
      </span>
      <button
        type="button"
        aria-label="Next theme"
        className="rounded-full p-1.5"
        onClick={() => go(1)}
      >
        <ChevronRight className="size-4" />
      </button>
      <button
        type="button"
        aria-label={mode === "dark" ? "Light" : "Dark"}
        disabled={scheme === "today"}
        className="rounded-full p-1.5 disabled:opacity-30"
        onClick={flip}
      >
        {mode === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </button>
    </nav>
  );
}
