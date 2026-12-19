import * as React from "react";
import { Button } from "@/components/ui/button";
import { Item } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import {
  AppSheet,
  AppSheetBody,
  AppSheetContent,
  AppSheetDescription,
  AppSheetHeader,
  AppSheetTitle,
} from "./AppSheet";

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
 * A row's problem with its one fix (design language 2.1, 2.4): the row's Button, filled, its target
 * the whole row (the row is `relative`), opens a small Dialog, a Drawer on a phone, naming `title`
 * with `why` and holding the fix and any way elsewhere, its children, the fix last.
 */
export function RowFix({
  label,
  title,
  why,
  variant = "default",
  className,
  children,
}: {
  label: string;
  title: string;
  why: string;
  /** `default` for the view's one primary (3.4), else `secondary`, filled too. */
  variant?: "default" | "secondary";
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button
        variant={variant}
        className="pointer-coarse:h-11 after:absolute after:inset-0 after:content-['']"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <AppSheet open={open} onOpenChange={setOpen}>
        <AppSheetContent small className={className}>
          <AppSheetHeader className="pr-12">
            <AppSheetTitle>{title}</AppSheetTitle>
            <AppSheetDescription>{why}</AppSheetDescription>
          </AppSheetHeader>
          <AppSheetBody className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {children}
          </AppSheetBody>
        </AppSheetContent>
      </AppSheet>
    </>
  );
}
