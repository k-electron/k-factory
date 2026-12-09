import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Classes for a Card that opens something when tapped: put them on the Card, and its title in a
 * `CardButton`. The Card shows the focus ring while that button has keyboard focus.
 */
export const BUTTON_CARD =
  "relative cursor-pointer transition-[color,box-shadow,background-color] hover:bg-accent/40 has-[[data-slot=card-button]:focus-visible]:border-ring has-[[data-slot=card-button]:focus-visible]:ring-[3px] has-[[data-slot=card-button]:focus-visible]:ring-ring/50";

/**
 * A Card's title as the Card's one button. Its hit area stretches over the whole Card, so a tap
 * anywhere on it presses the button; a control inside the Card sits above that area with
 * `relative z-10`.
 */
export function CardButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="card-button"
      className={cn(
        "cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']",
        className,
      )}
      {...props}
    />
  );
}
