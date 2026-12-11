import { type ReactNode, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { ColorScheme } from "../appearance";
import { navigate } from "../route";
import { DesignComponents } from "./DesignComponents";
import { DesignFoundations } from "./DesignFoundations";
import { DesignPatterns } from "./DesignPatterns";
import { SpecimenScheme } from "./DesignSpecimen";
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
  return (
    <SpecimenScheme.Provider value={scheme}>
      <div className={cn(scheme, "flex h-full flex-col bg-background text-foreground")}>
        <TopBar title="Design" subtitle="Settings" onBack={up} />
        <main className="flex-1 overflow-y-auto bg-background">
          <div className="sticky top-0 z-10 border-b bg-background px-3 py-2">
            <ToggleGroup
              type="single"
              variant="outline"
              aria-label="Shown in"
              value={scheme}
              onValueChange={(value) => isScheme(value) && setScheme(value)}
              className="mx-auto w-full max-w-2xl"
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
          </div>
          <div className="mx-auto grid max-w-2xl grid-cols-1 gap-5 p-3 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
            <p className="text-muted-foreground text-sm">
              The design language as k-factory draws it, from its own tokens and
              components. Each section has its number in docs/design-language.md. Light
              and Dark change this page only.
            </p>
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
        </main>
      </div>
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
