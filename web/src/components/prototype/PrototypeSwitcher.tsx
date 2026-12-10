/**
 * PROTOTYPE (#76, throwaway): the floating bar that flips between `?variant=` keys. It lives on
 * the prototype/drawn-graph branch only and never merges. Shown in dev builds, or a build made
 * with VITE_PROTOTYPE=1 for the demo video.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export const PROTOTYPE_ON = import.meta.env.DEV || import.meta.env.VITE_PROTOTYPE === "1";

export function readVariant(): string | null {
  return new URLSearchParams(window.location.search).get("variant");
}

export function useVariant(): string | null {
  const [variant, setVariant] = useState(readVariant);
  useEffect(() => {
    const onPop = () => setVariant(readVariant());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return PROTOTYPE_ON ? variant : null;
}

function setVariant(key: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("variant", key);
  window.history.replaceState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function PrototypeSwitcher({
  variants,
  current,
}: {
  variants: { key: string; name: string }[];
  current: string;
}) {
  const index = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );
  const step = (by: number) =>
    setVariant(
      variants[(index + by + variants.length) % variants.length]?.key ?? current,
    );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable], .xterm")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const v = variants[index];
  if (!PROTOTYPE_ON || !v) return null;
  return (
    <div
      data-prototype-switcher
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-foreground p-1 text-background shadow-lg"
    >
      <Button
        size="icon"
        variant="ghost"
        className="size-8 rounded-full hover:bg-background/20"
        aria-label="Previous variant"
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </Button>
      <span className="px-2 font-medium text-xs">
        {v.key} ({v.name})
      </span>
      <Button
        size="icon"
        variant="ghost"
        className="size-8 rounded-full hover:bg-background/20"
        aria-label="Next variant"
        onClick={() => step(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
