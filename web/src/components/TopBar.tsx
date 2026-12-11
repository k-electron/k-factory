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
 *
 * It is the one thing a page change leaves in place (ticket 189): the pages slide under it while
 * its words cross-fade. With `idea`, its title is where that Idea's name lands as its Session
 * opens.
 */
export function TopBar({
  title,
  subtitle,
  onBack,
  actions,
  notice,
  idea,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
  notice?: ReactNode;
  /** The Idea this page is a Session of, whose chip becomes the title as the page opens. */
  idea?: string;
}) {
  return (
    <header
      data-slot="topbar"
      className="relative flex h-14 shrink-0 items-center gap-2 border-b px-2 pt-[env(safe-area-inset-top)]"
    >
      {onBack ? (
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
      ) : (
        <div className="w-2" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-semibold leading-tight">
          {/* Sized to its words, so an Idea's name landing here scales rather than stretches. */}
          <span
            data-lands-idea={idea}
            className="inline-block max-w-full truncate align-top"
          >
            {title}
          </span>
        </h1>
        {subtitle ? (
          <p className="truncate text-muted-foreground text-xs leading-tight">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">{actions}</div>
      <div className="absolute inset-x-2 top-full z-20 mt-2 grid *:col-start-1 *:row-start-1">
        {notice}
        <HostNotice />
      </div>
    </header>
  );
}
