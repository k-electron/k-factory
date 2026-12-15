import { ListTree } from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { ColorScheme } from "../appearance";
import { SPECIMEN_PARTS } from "../designLanguage";
import { crossFadePage } from "../pageTransition";
import { goBack, navigate, whenBackLands } from "../route";
import { useGoToSection } from "../useGoToSection";
import { DesignComponents } from "./DesignComponents";
import { DesignFoundations } from "./DesignFoundations";
import { DesignIndex, INDEX_ID } from "./DesignIndex";
import { DesignPatterns } from "./DesignPatterns";
import { GoToSection, SectionLink, SpecimenScheme } from "./DesignSpecimen";
import { TopBar } from "./TopBar";

/** How Settings marks the history entry it opens the Design page from, so Up goes back. */
export const FROM_SETTINGS = { from: "settings" } as const;

const SCHEMES: Record<ColorScheme, string> = { light: "Light", dark: "Dark" };

const isScheme = (value: string): value is ColorScheme => Object.hasOwn(SCHEMES, value);

/**
 * Settings → Design (ticket 201): the design language as the app really renders it, to judge it
 * and to check a change against it. Every section is headed by the doc's number and drawn from
 * the app's own tokens and components. Light and Dark show this page only; the Device's
 * Appearance stays as it is. It opens in what the Device shows now.
 *
 * Each section's number is its address (`/settings/design#3.10`, ticket 266). The Sections
 * index opens the page, and the sticky bar's Sections link goes back to it from anywhere.
 */
export function DesignPage() {
  const [scheme, setScheme] = useState<ColorScheme>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );
  // Up returns to Settings: back through history where Settings opened this page, so Back and
  // Up agree (design language 3.1).
  const up = () =>
    whenBackLands(() => {
      if (window.history.state?.from === FROM_SETTINGS.from) goBack();
      else navigate({ page: "settings", tab: "k-factory" });
    });
  const scroller = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [parts, drawAll] = useDrawnParts(SPECIMEN_PARTS.length);
  // A section not drawn yet draws the whole page first, so a tap on the index or a new address
  // never goes nowhere while the parts below still draw (issues 407, 509).
  const goTo = useGoToSection({ scroller, bar, content, end, drawAll });
  return (
    <SpecimenScheme.Provider value={scheme}>
      <GoToSection.Provider value={goTo}>
        <div className={cn(scheme, "flex h-full flex-col bg-background text-foreground")}>
          <TopBar title="Design" subtitle="Settings" onBack={up} />
          {/* What is placed out of the flow, like words for a screen reader alone, stays inside the
            scroller, so only the content scrolls, whichever section the address names. */}
          <main ref={scroller} className="relative flex-1 overflow-y-auto bg-background">
            {/* The sticky bar stands on a band over the page (Storyboard 18, ticket 356). */}
            <div
              ref={bar}
              data-slot="design-bar"
              className="sticky top-0 z-10 border-b bg-shade-band px-3 py-2"
            >
              <div className="mx-auto flex w-full max-w-2xl gap-2">
                <ToggleGroup
                  type="single"
                  variant="outline"
                  aria-label="Shown in"
                  value={scheme}
                  onValueChange={(value) =>
                    isScheme(value) && crossFadePage(() => setScheme(value))
                  }
                  className="flex-1"
                >
                  {(Object.entries(SCHEMES) as [ColorScheme, string][]).map(
                    ([value, label]) => (
                      <ToggleGroupItem
                        key={value}
                        value={value}
                        className="min-h-9 flex-1 pointer-coarse:min-h-11"
                      >
                        {label}
                      </ToggleGroupItem>
                    ),
                  )}
                </ToggleGroup>
                <Button asChild variant="outline" className="pointer-coarse:h-11">
                  <SectionLink to={INDEX_ID}>
                    <ListTree aria-hidden />
                    Sections
                  </SectionLink>
                </Button>
              </div>
            </div>
            <div
              ref={content}
              data-slot="design-content"
              className="mx-auto grid max-w-2xl grid-cols-1 gap-5 p-3 pb-[max(--spacing(3),env(safe-area-inset-bottom))]"
            >
              <DesignIndex page={content} />
              {SPECIMEN_PARTS.slice(0, parts).map(({ number, name }) => {
                const Sections = SECTIONS_OF[number];
                return (
                  <Part key={number} number={number} name={name}>
                    {Sections && <Sections />}
                  </Part>
                );
              })}
            </div>
            <div ref={end} aria-hidden />
          </main>
        </div>
      </GoToSection.Provider>
    </SpecimenScheme.Provider>
  );
}

/** The doc's three parts, in order, each with what draws its sections. */
const SECTIONS_OF: Record<string, () => ReactNode> = {
  "1": DesignFoundations,
  "2": DesignComponents,
  "3": DesignPatterns,
};

/**
 * How many of the page's parts are drawn. Opening the page renders it whole inside the one
 * frame where the pages cross over, which is too long a frame for the whole specimen (§1.6,
 * ticket 284): so the page opens with its bar and Sections index, the first screen, and each
 * part follows in its own `startTransition`, below the first screen and in the background.
 * Opened at a section's address, or going to one not drawn yet, every part draws at once, so
 * the page can land there.
 */
function useDrawnParts(all: number): [drawn: number, drawAll: () => void] {
  const [drawn, setDrawn] = useState(() => (window.location.hash ? all : 0));
  useEffect(() => {
    if (drawn < all) startTransition(() => setDrawn(drawn + 1));
  }, [drawn, all]);
  // One function for the page's life, so the address's landing doesn't run again each render.
  const drawAll = useCallback(() => setDrawn(all), [all]);
  return [drawn, drawAll];
}

/** One of the doc's three parts, with its sections under it. */
function Part({
  number,
  name,
  children,
}: {
  number: string;
  name: string;
  children: ReactNode;
}) {
  return (
    // Glides up or down as a filter changes the Sections index above it (issue 398).
    <div data-glide={`part:${number}`} className="grid grid-cols-1 gap-5">
      <h2 className="border-b pb-2 font-semibold text-lg">
        {number}. {name}
      </h2>
      {children}
    </div>
  );
}
