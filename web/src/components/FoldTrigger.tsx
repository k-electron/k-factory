import { ChevronRight } from "lucide-react";
import type { ComponentProps } from "react";
import { CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

/**
 * A fold's row (design language 2.3, ticket 837): a chevron that turns as the fold opens, then
 * its words in their own colour, 36 px, 44 px on a coarse pointer. Progress's folds, the Idea
 * sheet's "Open a Session at…", the Pipeline's Empty Flows and a transcript's folded block all
 * use it, so one level down reads the same wherever it is. `className` sets its place's inset
 * and size only.
 */
export function FoldTrigger({
  className,
  children,
  ...props
}: ComponentProps<typeof CollapsibleTrigger>) {
  return (
    <CollapsibleTrigger
      className={cn(
        "flex min-h-9 w-full items-center gap-2 rounded-md text-left text-sm pointer-coarse:min-h-11 [&[data-state=open]>svg]:rotate-90",
        className,
      )}
      {...props}
    >
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground transition-transform"
        aria-hidden
      />
      {children}
    </CollapsibleTrigger>
  );
}
