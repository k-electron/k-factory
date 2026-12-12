import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { usePauseWhenUnseen } from "../decoration";
import { motionToken } from "../motion";
import { HostNotice } from "./HostNotice";

/**
 * The bar at the top of every page: a back button where there is somewhere to go back to. Its
 * notice slot floats just under it, over the content, so a notice's arrival shifts nothing
 * (design language 3.2): the page's `notice`, and the Host notice over it (ticket 171), which
 * outranks it. The slot alone says where they sit; both lie in one grid cell, so one fading out
 * as the other slides in moves neither.
 *
 * Its lower edge is a gradient hairline (ticket 244, design language 3.12). With `live`, a
 * running Session's page, a light in the Live colour travels along it.
 */
export function TopBar({
  title,
  subtitle,
  onBack,
  actions,
  notice,
  live,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
  notice?: ReactNode;
  /** True while this page's Session runs and needs nothing from the Owner. */
  live?: boolean;
}) {
  return (
    <header className="decor-hairline relative flex h-14 shrink-0 items-center gap-2 border-b px-2 pt-[env(safe-area-inset-top)]">
      {onBack ? (
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
      ) : (
        <div className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-semibold leading-tight tracking-title">{title}</h1>
        {subtitle ? (
          <p className="truncate text-muted-foreground text-xs leading-tight">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">{actions}</div>
      {live === undefined ? null : <HairlineLight on={live} />}
      {/* Marked for PageMain, which keeps room under what it covers (ticket 227). */}
      <div
        data-notice-slot
        className="absolute inset-x-2 top-full z-20 mt-2 grid *:col-start-1 *:row-start-1"
      >
        {notice}
        <HostNotice />
      </div>
    </header>
  );
}

/**
 * The light along a running Session's hairline, the way Figma shows someone at work (ticket
 * 244). It fades in as the Session runs and out as it waits or ends, travelling on until it has
 * faded, then rests; it rests too while the page is hidden.
 */
function HairlineLight({ on }: { on: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  usePauseWhenUnseen(holder);
  // Travels while shown and through its fade out, so it never stops where it can be seen.
  const [travels, setTravels] = useState(on);
  useEffect(() => {
    if (on) {
      setTravels(true);
      return;
    }
    const rest = setTimeout(() => setTravels(false), motionToken("close").duration);
    return () => clearTimeout(rest);
  }, [on]);
  return (
    <div
      ref={holder}
      aria-hidden
      data-slot="topbar-light"
      data-on={on || undefined}
      // Over the bar's last 8 px, its hairline included, and never past it.
      className="decor-light pointer-events-none absolute inset-x-0 -bottom-px h-2 overflow-hidden"
    >
      {travels ? <div className="decor-travel absolute inset-0" /> : null}
    </div>
  );
}
