import type * as React from "react";
import { SheetContent } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../hooks";

/**
 * The app's Sheet: from the bottom on a phone, from the right elsewhere, scrolling when its
 * content is taller than the screen.
 */
export function AppSheetContent({
  className,
  ...props
}: Omit<React.ComponentProps<typeof SheetContent>, "side">) {
  const phone = useIsPhone();
  return (
    <SheetContent
      side={phone ? "bottom" : "right"}
      className={cn("max-h-[92dvh] gap-0 overflow-y-auto sm:max-w-lg", className)}
      {...props}
    />
  );
}

/** The body under a Sheet's header, with room for a phone's home indicator. */
export function AppSheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid gap-5 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]",
        className,
      )}
      {...props}
    />
  );
}
