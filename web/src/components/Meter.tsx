import type { LucideIcon } from "lucide-react";
import type * as React from "react";
import { type CSSProperties, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  litTicks,
  METER_TICKS,
  type MeterLevel,
  type MeterLines,
  meterLevel,
} from "../meters";
import { Figure } from "./Figure";

/** A level's fill: neutral until a line is passed, then attention, then danger (design 1.1). */
export const LEVEL_FILL: Record<MeterLevel, string> = {
  neutral: "bg-muted-foreground",
  attention: "bg-status-attention",
  danger: "bg-destructive",
};

/** A level's words and marks, in the same colour as its fill. */
export const LEVEL_TEXT: Record<MeterLevel, string> = {
  neutral: "text-muted-foreground",
  attention: "text-status-attention",
  danger: "text-status-danger",
};

/**
 * The fill's finish (ticket 245, Stripe's gradients): it brightens towards its tip, from its
 * level's colour to the same colour lighter in OKLCH, keeping its chroma and hue, so the level's
 * colour is still the one colour it shows. Where a browser can't derive a colour this way, the
 * declaration drops and the fill is its plain level colour.
 */
const TIP_BRIGHTENS: CSSProperties = {
  backgroundImage:
    "linear-gradient(in oklch to right, currentColor, oklch(from currentColor calc(l + 0.1) c h))",
};

/** What a crossing glows in: its new level's colour (design language 1.5). */
const GLOW_COLOUR: Record<MeterLevel, string> = {
  neutral: "var(--muted-foreground)",
  attention: "var(--status-attention)",
  danger: "var(--destructive)",
};

const RANK: Record<MeterLevel, number> = { neutral: 0, attention: 1, danger: 2 };

/**
 * How many times a reading has risen past a line since this meter was drawn (ticket 245). The
 * first reading is a first draw, not a crossing, and a reading that falls asks nothing of the
 * Owner, so neither counts.
 */
function useRises(level: MeterLevel, known: boolean): number {
  const [seen, setSeen] = useState<MeterLevel | null>(known ? level : null);
  const [rises, setRises] = useState(0);
  if (known && level !== seen) {
    setSeen(level);
    if (seen !== null && RANK[level] > RANK[seen]) setRises(rises + 1);
  }
  return rises;
}

/** The level of `value` against `lines`; neutral before any reading. */
export const levelOf = (value: number | null, lines: MeterLines): MeterLevel =>
  value === null ? "neutral" : meterLevel(value, lines);

/**
 * A level against a limit (ticket 167): context fill, plan usage. shadcn has no component with a
 * meter's meaning, so this draws as shadcn's Progress does, as a `role="meter"` whose lines are
 * passed in: its fill takes colour only once the value passes them. The lines show as
 * ticks on the track (ticket 245), under the fill, so the next one ahead is the one in view and
 * the fill covers each as it passes. A tick is 2 px wide, so its middle covers whole device pixels
 * at any scale and reads at 3:1 in WebKit too, where a 1 px line half a pixel off drew faint
 * (ticket 510). Give it a name
 * (`aria-label`) and words (`aria-valuetext`) that say the number and what it means. `value` is
 * a whole percent, or null before the first reading, when the meter is empty.
 *
 * Without `lines` it is the one progress bar (issue 831): a task with a known end, such as an
 * Update's steps, as a `role="progressbar"` with no ticks, filled in the primary colour.
 *
 * As `variant="ticks"` (ticket 838) it is the same element drawn as seven ticks in the bar's
 * 40 px, for a meter inline in a row at text size, where a bar is too thin to read on a phone.
 * Lit ticks are 3 px by 12 px in the level's colour; unlit ones are 3 px dots in the track's, so
 * the lit part reads as a quantity. Ticks carry no line marks, brightening or glow.
 *
 * Neither draw animates its fill: it changes with the number beside it (ADR 0039). The one
 * motion a meter has is the TopBar's glow as a reading rises past a line.
 */
export function Meter({
  value,
  lines,
  variant = "bar",
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  value: number | null;
  lines?: MeterLines;
  variant?: "bar" | "ticks";
}) {
  const level = lines ? levelOf(value, lines) : "neutral";
  const fill = lines ? LEVEL_FILL[level] : "bg-primary";
  const shown = Math.min(100, Math.max(0, value ?? 0));
  const ticks = variant === "ticks";
  const lit = litTicks(value);
  return (
    // A div, not a native <meter> or <progress>: neither takes shadcn's look on iOS Safari,
    // and a meter's colours follow the browser's own optimum rules, not the lines passed in.
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is meter or progressbar, and both take the value attributes.
    <div
      role={lines ? "meter" : "progressbar"}
      data-slot="meter"
      data-level={lines ? level : undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value ?? undefined}
      className={cn(
        ticks
          ? "flex h-3 w-fit items-center gap-0.75"
          : "relative h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/20",
        className,
      )}
      {...props}
    >
      {ticks ? (
        Array.from({ length: METER_TICKS }, (_, tick) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the ticks are fixed places.
            key={tick}
            aria-hidden
            data-slot="meter-tick"
            data-lit={tick < lit || undefined}
            className={cn(
              "w-0.75 rounded-full",
              tick < lit ? ["h-3", fill] : "h-0.75 bg-muted-foreground/20",
            )}
          />
        ))
      ) : (
        <>
          {(lines ? [lines.attention, lines.danger] : []).map((line) => (
            <span
              key={line}
              aria-hidden
              data-slot="meter-line"
              className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-muted-foreground"
              style={{ left: `${line}%` }}
            />
          ))}
          <div
            data-slot="meter-indicator"
            className={cn(
              // Scaled from its start, so its finish spans the fill it shows.
              "relative h-full w-full origin-left",
              // Its level's colour as `color` too, which the tip's brightening follows (ticket 245).
              lines ? [fill, LEVEL_TEXT[level]] : "bg-primary text-primary",
            )}
            style={{ ...TIP_BRIGHTENS, transform: `scaleX(${shown / 100})` }}
          />
        </>
      )}
    </div>
  );
}

/** A reading's value as a Figure draws it: the foreground, or its level's colour past a line. */
export const levelTone = (level: MeterLevel): string | undefined =>
  level === "neutral" ? undefined : LEVEL_TEXT[level];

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
  const rises = useRises(level, value !== null);
  return (
    <Popover>
      <div
        className={cn(
          "pressable relative flex min-h-9 shrink-0 items-center rounded-md has-[button:focus-visible]:ring-[3px] has-[button:focus-visible]:ring-ring/50 pointer-coarse:min-h-11",
          // Short, it gives a crowded TopBar's title what it can (ticket 262).
          compact ? "min-w-11 gap-1 px-1.5" : "gap-1.5 px-2",
        )}
      >
        {!compact && rises > 0 ? (
          // A reading crossed a line: glow once in its new level's colour, then rest (ticket
          // 245, design language 1.5). Keyed by the crossing, so each one plays anew.
          <span
            key={rises}
            aria-hidden
            data-slot="meter-glow"
            className="decor-glow decor-glow-once"
            style={{ "--decor-glow-colour": GLOW_COLOUR[level] } as CSSProperties}
          />
        ) : null}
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
        <Figure
          aria-hidden
          unit={compact ? undefined : unit}
          value={meterNumber(value)}
          tone={levelTone(level)}
          className={cn("whitespace-nowrap text-right text-xs", !compact && "min-w-7")}
        />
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
