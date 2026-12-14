import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { CollapsibleTrigger } from "@/components/ui/collapsible";

/**
 * A fold's trigger inside a sheet: a chevron that turns as the fold opens, then its words, a
 * 44 px row on a coarse pointer. Progress's folds and the Idea sheet's "Open a Session at…"
 * (ticket 257) share it, so one level down reads the same wherever it is.
 */
export function FoldTrigger({ children }: { children: ReactNode }) {
  return (
    <CollapsibleTrigger className="flex min-h-9 w-full items-center gap-2 rounded-md text-left text-sm pointer-coarse:min-h-11 [&[data-state=open]>svg]:rotate-90">
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground transition-transform"
        aria-hidden
      />
      {children}
    </CollapsibleTrigger>
  );
}
