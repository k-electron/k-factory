import { ListTree } from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { ColorScheme } from "../appearance";
import { SPECIMEN_PARTS } from "../designLanguage";
import { afterPageChange, crossFadePage } from "../pageTransition";
import { closeTo } from "../route";
import { DesignComponents } from "./DesignComponents";
import { DesignFoundations } from "./DesignFoundations";
import { DesignIndex, INDEX_ID } from "./DesignIndex";
import { DesignPatterns } from "./DesignPatterns";
import { landAt, SectionLink, SpecimenScheme } from "./DesignSpecimen";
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
  // Up agree, and otherwise in place of this entry (design language 3.1).
  const up = () => closeTo({ page: "settings", tab: "k-factory" }, FROM_SETTINGS.from);
  const content = useRef<HTMLDivElement>(null);
  // Drawing the whole specimen in the frame where the pages cross over makes that frame too long
  // (1.6 rule 10, ticket 284), so the page opens with its bar and Sections index and draws its
  // parts once it has crossed, in the background, as a Workspace's page does; opened at an address, it draws them at once.
  const [whole, setWhole] = useState(() => window.location.hash !== "");
  useEffect(() => afterPageChange(() => startTransition(() => setWhole(true))), []);
  // The address lands at once when its place is drawn: the page is what arrives, and its
  // crossing over is the motion. One picked or typed in before the parts drew lands as they
  // draw (issues 407, 509); after that the browser goes to an address itself.
  // biome-ignore lint/correctness/useExhaustiveDependencies: lands again only when the parts draw
  useLayoutEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (id) landAt(id, "instant");
  }, [whole]);
  return (
    <SpecimenScheme.Provider value={scheme}>
      <div className={cn(scheme, "flex h-full flex-col bg-background text-foreground")}>
        <TopBar title="Design" subtitle="Settings" onBack={up} />
        {/* What is placed out of the flow, like words for a screen reader alone, stays inside the
            scroller, so only the content scrolls, whichever section the address names. A
            section goes under the sticky bar, where the content starts: the bar's padding,
            its tallest control (taller to a finger) and its border, then the content's own. */}
        <main
          className={cn(
            "relative flex-1 overflow-y-auto bg-background scroll-smooth motion-reduce:scroll-auto",
            "scroll-pt-[calc(--spacing(4)+--spacing(9)+--spacing(0.25)+--spacing(3))]",
            "pointer-coarse:scroll-pt-[calc(--spacing(4)+--spacing(11)+--spacing(0.25)+--spacing(3))]",
          )}
        >
          {/* The sticky bar stands on a band over the page (Storyboard 18, ticket 356). */}
          <div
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
            className="mx-auto flex max-w-2xl flex-col gap-5 p-3 pb-[max(--spacing(3),env(safe-area-inset-bottom))]"
          >
            <DesignIndex page={content} />
            {whole &&
              SPECIMEN_PARTS.map(({ number, name }) => {
                const Sections = SECTIONS_OF[number];
                return (
                  <Part key={number} number={number} name={name}>
                    {Sections && <Sections />}
                  </Part>
                );
              })}
          </div>
        </main>
      </div>
    </SpecimenScheme.Provider>
  );
}

/** The doc's three parts, in order, each with what draws its sections. */
const SECTIONS_OF: Record<string, () => ReactNode> = {
  "1": DesignFoundations,
  "2": DesignComponents,
  "3": DesignPatterns,
};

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
    <div data-glide={`part:${number}`} className="flex flex-col gap-5">
      <h2 className="border-b pb-2 font-semibold text-base tracking-title">
        {number}. {name}
      </h2>
      {children}
    </div>
  );
}
