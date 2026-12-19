import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A reading with a denominator or a unit (ticket 836, design language 1.8): data, so in the code
 * font at the size of the words around it; its value strong, in the foreground or `tone`, a
 * meter level's colour; its unit before it and the rest muted.
 */
export function Figure({
  value,
  rest,
  unit,
  tone = "text-foreground",
  className,
  ...props
}: React.ComponentProps<"span"> & {
  value: string;
  rest?: string;
  unit?: string;
  tone?: string;
}) {
  return (
    <span
      data-slot="figure"
      className={cn("font-mono text-muted-foreground", className)}
      {...props}
    >
      {unit ? `${unit} ` : ""}
      <span data-slot="figure-value" className={cn("font-medium", tone)}>
        {value}
      </span>
      {rest ? ` ${rest}` : ""}
    </span>
  );
}
