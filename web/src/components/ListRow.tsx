import type * as React from "react";
import { Button } from "@/components/ui/button";
import { Item } from "@/components/ui/item";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * One row of a short list, such as an Idea's Tickets or History (design language 2.4): shadcn's
 * Item at its row size, read as a list item. With `asChild` the whole row is its one link or
 * button, its target bleeding past the words, and `action` sits beside it, such as the Issue's
 * Change. Its glide name marks the list item, which is what moves.
 */
export function ListRow({
  action,
  "data-glide": glide,
  ...props
}: React.ComponentProps<typeof Item> & {
  action?: React.ReactNode;
  "data-glide"?: string;
}) {
  if (!props.asChild && !action)
    return <Item role="listitem" size="row" data-glide={glide} {...props} />;
  return (
    // biome-ignore lint/a11y/useSemanticElements: its list is ItemGroup, a div with the list role
    <div role="listitem" data-glide={glide} className="flex min-w-0 items-center gap-2">
      <Item size="row" {...props} className={cn(action && "mr-0", props.className)} />
      {action}
    </div>
  );
}

/**
 * A row's problem with its one fix (design language 2.1 and 2.4, ticket 840): the row's state, a
 * Dense ghost Button lifted over the row's own target, opens a Popover by tap that says why in
 * one line and holds the fix, one Button. Never a form or a second action.
 */
export function RowProblem({
  state,
  why,
  className,
  children,
}: {
  /** The state the row shows, such as `Exited`. */
  state: string;
  why: string;
  /** The Popover's. */
  className?: string;
  /** The fix. */
  children: React.ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          data-dense
          className="relative z-10 -my-1.5 h-7 shrink-0 px-2 font-normal text-muted-foreground pointer-coarse:h-8"
        >
          {state}
        </Button>
      </PopoverTrigger>
      <PopoverContent className={cn("grid w-64 gap-3", className)}>
        <p className="text-sm">{why}</p>
        {children}
      </PopoverContent>
    </Popover>
  );
}
