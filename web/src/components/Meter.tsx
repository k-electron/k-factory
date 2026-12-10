import type { LucideIcon } from "lucide-react";
import type * as React from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { type MeterLevel, type MeterLines, meterLevel } from "../meters";

/** A level's fill: neutral until a line is passed, then attention, then danger (design 1.1). */
const LEVEL_FILL: Record<MeterLevel, string> = {
  neutral: "bg-muted-foreground",
  attention: "bg-status-attention",
  danger: "bg-destructive",
};

/** A level's number, in the same colour as its fill. */
export const LEVEL_TEXT: Record<MeterLevel, string> = {
  neutral: "text-muted-foreground",
  attention: "text-status-attention",
  danger: "text-destructive",
};

/** The level of `value` against `lines`; neutral before any reading. */
export const levelOf = (value: number | null, lines: MeterLines): MeterLevel =>
  value === null ? "neutral" : meterLevel(value, lines);

/**
 * A level against a limit (ticket 167): context fill, plan usage. shadcn has no component with a
 * meter's meaning, so this is shadcn's Progress, drawn the same way, as a `role="meter"` whose
 * lines are passed in: its fill takes colour only once the value passes them. Give it a name
 * (`aria-label`) and words (`aria-valuetext`) that say the number and what it means. `value` is
 * a whole percent, or null before the first reading, when the meter is empty.
 */
export function Meter({
  value,
  lines,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  value: number | null;
  lines: MeterLines;
}) {
  const level = levelOf(value, lines);
  const shown = Math.min(100, Math.max(0, value ?? 0));
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native <meter> can't take shadcn's look on iOS Safari, and its colours follow the browser's own optimum rules, not the lines passed in.
    <div
      role="meter"
      data-slot="meter"
      data-level={level}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value ?? undefined}
      className={cn(
        "relative h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/20",
        className,
      )}
      {...props}
    >
      <div
        data-slot="meter-indicator"
        className={cn(
          "h-full w-full transition-[transform,background-color] duration-(--motion-open-duration) ease-(--motion-open-easing)",
          LEVEL_FILL[level],
        )}
        style={{ transform: `translateX(-${100 - shown}%)` }}
      />
    </div>
  );
}

/** A meter's number as it reads: "16%", or "—" before the first reading (never 0%). */
export const meterNumber = (value: number | null): string =>
  value === null ? "—" : `${value}%`;

/**
 * A meter where it is glanced at, in a TopBar: its icon, the Meter and its number. A tap opens
 * the detail behind it, `children`, in a Popover (design 2.1: by tap, never by hover). The
 * whole of it is the tap target, at the target size for the pointer.
 */
export function MeterPopover({
  icon: Icon,
  label,
  value,
  lines,
  valueText,
  unit,
  compact = false,
  children,
}: {
  icon: LucideIcon;
  /** The meter's name, which also names its detail: "Context fill". */
  label: string;
  value: number | null;
  lines: MeterLines;
  /** The number and what it means, for a screen reader. */
  valueText: string;
  /** What the number is of, shown before it where the meter could mean more than one: "5h". */
  unit?: string;
  /**
   * Its icon and number only, where a TopBar is short of room: the Meter is still there for a
   * screen reader, and the detail a tap away.
   */
  compact?: boolean;
  /** The detail the Popover shows. */
  children: React.ReactNode;
}) {
  const level = levelOf(value, lines);
  return (
    <Popover>
      <div className="relative flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2 hover:bg-accent has-[button:focus-visible]:ring-[3px] has-[button:focus-visible]:ring-ring/50 pointer-coarse:min-h-11">
        <Icon aria-hidden className={cn("size-4 shrink-0", LEVEL_TEXT[level])} />
        <span className={compact ? "sr-only" : "contents"}>
          <Meter
            value={value}
            lines={lines}
            aria-label={label}
            aria-valuetext={valueText}
            className="w-8"
          />
        </span>
        <span
          aria-hidden
          className={cn(
            "min-w-7 whitespace-nowrap text-right text-xs tabular-nums",
            LEVEL_TEXT[level],
          )}
        >
          {unit && !compact ? `${unit} ` : ""}
          {meterNumber(value)}
        </span>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${label} details`}
            className="absolute inset-0 cursor-pointer rounded-md outline-none"
          />
        </PopoverTrigger>
      </div>
      <PopoverContent aria-label={label} align="end" className="grid gap-3 text-sm">
        {children}
      </PopoverContent>
    </Popover>
  );
}
