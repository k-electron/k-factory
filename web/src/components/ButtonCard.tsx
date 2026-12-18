import type * as React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { pressHandlers } from "../decoration";

/**
 * A Card that opens something when tapped. Put its title in a `ButtonCardTrigger`: that button's
 * hit area covers the whole Card, and the Card shows the focus ring while it has keyboard focus.
 * A control inside the Card sits above the hit area with `relative z-10`. With `decor-press` it
 * presses in under a finger (ticket 240).
 */
export function ButtonCard({ className, ...props }: React.ComponentProps<typeof Card>) {
  return (
    <Card
      {...pressHandlers}
      className={cn(
        "relative cursor-pointer transition-[color,background-color] hover:bg-accent/40",
        "has-[[data-slot=button-card-trigger]:focus-visible]:border-ring has-[[data-slot=button-card-trigger]:focus-visible]:ring-[3px] has-[[data-slot=button-card-trigger]:focus-visible]:ring-ring/50",
        className,
      )}
      {...props}
    />
  );
}

/** A `ButtonCard`'s one button, holding its title. */
export function ButtonCardTrigger({
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="button-card-trigger"
      className={cn(
        // The hit area takes the Card's corners (Card is rounded-lg).
        "cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-lg after:content-['']",
        className,
      )}
      {...props}
    />
  );
}
