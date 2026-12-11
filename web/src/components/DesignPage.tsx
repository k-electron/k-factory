import { ListTree } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { ColorScheme } from "../appearance";
import { navigate } from "../route";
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
  const up = () => {
    if (window.history.state?.from === FROM_SETTINGS.from) window.history.back();
    else navigate({ page: "settings" });
  };
  const scroller = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const goTo = useGoToSection({ scroller, bar, content, end });
  return (
    <SpecimenScheme.Provider value={scheme}>
      <GoToSection.Provider value={goTo}>
        <div className={cn(scheme, "flex h-full flex-col bg-background text-foreground")}>
          <TopBar title="Design" subtitle="Settings" onBack={up} />
          {/* What is placed out of the flow, like words for a screen reader alone, stays inside the
            scroller, so only the content scrolls, whichever section the address names. */}
          <main ref={scroller} className="relative flex-1 overflow-y-auto bg-background">
            <div
              ref={bar}
              data-testid="design-bar"
              className="sticky top-0 z-10 border-b bg-background px-3 py-2"
            >
              <div className="mx-auto flex w-full max-w-2xl gap-2">
                <ToggleGroup
                  type="single"
                  variant="outline"
                  aria-label="Shown in"
                  value={scheme}
                  onValueChange={(value) => isScheme(value) && setScheme(value)}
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
              <DesignIndex />
              <Part number="1" name="Foundations">
                <DesignFoundations />
              </Part>
              <Part number="2" name="Components">
                <DesignComponents />
              </Part>
              <Part number="3" name="Patterns">
                <DesignPatterns />
              </Part>
            </div>
            <div ref={end} aria-hidden />
          </main>
        </div>
      </GoToSection.Provider>
    </SpecimenScheme.Provider>
  );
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
    <div className="grid grid-cols-1 gap-5">
      <h2 className="border-b pb-2 font-semibold text-lg">
        {number}. {name}
      </h2>
      {children}
    </div>
  );
}
