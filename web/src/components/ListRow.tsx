import type * as React from "react";
import { Item, ItemTitle } from "@/components/ui/item";
import { cn } from "@/lib/utils";

/**
 * One row of a short list inside a Sheet's section, such as an Idea's Tickets or History: shadcn's
 * Item, read as a list item. It has no inset of its own, because the Sheet already pads its
 * sections and the rows line up with the section's heading; and its rows sit close, so a phone
 * shows more of them.
 */
export function ListRow({ className, ...props }: React.ComponentProps<typeof Item>) {
  return (
    <Item
      role="listitem"
      size="sm"
      className={cn("flex-nowrap gap-2 px-0 py-1", className)}
      {...props}
    />
  );
}

/** A ListRow's text, in the list's regular weight and free to shrink, wrap or truncate. */
export function ListRowTitle({
  className,
  ...props
}: React.ComponentProps<typeof ItemTitle>) {
  return <ItemTitle className={cn("w-auto min-w-0 font-normal", className)} {...props} />;
}
