import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { HostNotice } from "./HostNotice";

/**
 * The bar at the top of every page: a back button where there is somewhere to go back to. Its
 * notice slot floats just under it, over the content, so a notice's arrival shifts nothing
 * (design language 3.2): the page's `notice`, and the Host notice over it (ticket 171), which
 * outranks it. The slot alone says where they sit; both lie in one grid cell, so one fading out
 * as the other slides in moves neither.
 */
export function TopBar({
  title,
  subtitle,
  onBack,
  actions,
  notice,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
  notice?: ReactNode;
}) {
  return (
    <header className="relative flex h-14 shrink-0 items-center gap-2 border-b px-2 pt-[env(safe-area-inset-top)]">
      {onBack ? (
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
      ) : (
        <div className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-semibold leading-tight">{title}</h1>
        {subtitle ? (
          <p className="truncate text-muted-foreground text-xs leading-tight">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">{actions}</div>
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
