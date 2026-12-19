import type * as React from "react";
import { Item } from "@/components/ui/item";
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
