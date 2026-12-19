import type * as React from "react";
import { cn } from "@/lib/utils";
import { inkParts } from "../meters";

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

/**
 * A stat tile on Home (tickets 839 and 851, design language 3.8): a quiet block on the muted
 * fill, no border and no shadow, one radius step inside the cards beside it. On a `Card`.
 */
export const TILE = "gap-1 rounded-lg border-0 bg-shade-band px-3 py-3";

/** A tile's dot and label line: the dot in the colour its number speaks, the label muted. */
export function TileLabel({
  dot,
  children,
}: {
  /** The dot's fill, as `bg-status-live`. */
  dot: string;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
      <span
        data-slot="tile-dot"
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full", dot)}
      />
      {children}
    </span>
  );
}

/** A tile's status word, under its number, from the bands it falls in. */
export function TileStatus({ tone, children }: { tone?: string; children: string }) {
  return (
    <span
      data-slot="tile-status"
      className={cn("min-h-[1lh] font-medium text-foreground text-xs", tone)}
    >
      {children}
    </span>
  );
}

/**
 * A change or meaning line (ticket 851, 1.8): its words muted, each number or time in it in
 * ink, so the figure is what the eye finds.
 */
export function Ink({ words }: { words: string }) {
  return inkParts(words).map(({ text, ink }, index) =>
    ink ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: a line's parts, in its order, never move
      <span key={index} data-ink className="font-medium text-foreground">
        {text}
      </span>
    ) : (
      text
    ),
  );
}
