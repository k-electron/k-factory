import { ChartNoAxesColumn, Gauge } from "lucide-react";
import { PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { ContextReading, PlanUsage } from "../../../src/shared/api.ts";
import { ago } from "../ago";
import {
  CONTEXT_LINES,
  contextFill,
  contextValueText,
  contextWords,
  fullerWindow,
  PLAN_LINES,
} from "../meters";
import { LEVEL_TEXT, levelOf, Meter, MeterPopover, meterNumber } from "./Meter";

const TOKENS = new Intl.NumberFormat("en-US");

/**
 * A Session's context fill in its TopBar (ticket 167), in the terminal and the Reading view
 * alike. A tap opens the detail: the tokens against the whole window, how old the reading is,
 * and the plan's usage.
 */
export function ContextMeter({
  reading,
  plan,
}: {
  reading: ContextReading | null;
  plan: PlanUsage;
}) {
  const fill = contextFill(reading);
  const words = contextWords(fill);
  return (
    <MeterPopover
      icon={Gauge}
      label="Context fill"
      value={fill}
      lines={CONTEXT_LINES}
      valueText={contextValueText(fill)}
    >
      <PopoverHeader>
        <PopoverTitle>Context fill</PopoverTitle>
      </PopoverHeader>
      {reading ? (
        <div className="grid gap-1.5">
          <Meter
            value={fill}
            lines={CONTEXT_LINES}
            aria-label="Context fill"
            aria-valuetext={contextValueText(fill)}
          />
          <p className={LEVEL_TEXT[levelOf(fill, CONTEXT_LINES)]}>
            {fill}% of the window{words ? ` · ${words}` : ""}
          </p>
          <p className="text-muted-foreground">
            {TOKENS.format(reading.tokens)} of {TOKENS.format(reading.windowSize)} tokens
          </p>
          <p className="text-muted-foreground">Read {ago(reading.readAt, Date.now())}</p>
        </div>
      ) : (
        <p className="text-muted-foreground">
          No reading yet. It shows once Claude Code has replied.
        </p>
      )}
      <Separator />
      <PlanUsageDetail plan={plan} />
    </MeterPopover>
  );
}

/** The plan's fuller window, its meter and when it resets; the account's, not the Session's. */
function PlanUsageDetail({ plan }: { plan: PlanUsage }) {
  const shown = fullerWindow(plan);
  const value = shown ? Math.round(shown.window.usedPercentage) : null;
  return (
    <div className="grid gap-1.5">
      <p className="flex items-center gap-1.5 font-medium">
        <ChartNoAxesColumn aria-hidden className="size-4" /> Plan usage
      </p>
      {shown && value !== null ? (
        <>
          <Meter
            value={value}
            lines={PLAN_LINES}
            aria-label="Plan usage"
            aria-valuetext={`${shown.name === "5h" ? "5-hour" : "Weekly"} window ${value}% used`}
          />
          <p className={LEVEL_TEXT[levelOf(value, PLAN_LINES)]}>
            {shown.name} {value}%
          </p>
          <p className="text-muted-foreground">
            Resets {resetTime(shown.window.resetsAt)}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground">No reading yet</p>
      )}
    </div>
  );
}

/** A reset as a clock time, with its day when that isn't today (design language 4). */
function resetTime(at: number): string {
  const when = new Date(at);
  const time = when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return when.toDateString() === new Date().toDateString()
    ? `at ${time}`
    : `${when.toLocaleDateString([], { weekday: "short" })} ${time}`;
}

/**
 * Context fill where it sits in a row (ticket 167): the Idea sheet's Session row and beside a
 * Route that continues the Session. Its words show once it passes its first line.
 */
export function ContextFill({
  reading,
  className,
}: {
  reading: ContextReading | null;
  className?: string;
}) {
  const fill = contextFill(reading);
  const words = contextWords(fill);
  const level = levelOf(fill, CONTEXT_LINES);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs", className)}>
      <Gauge aria-hidden className={cn("size-3.5 shrink-0", LEVEL_TEXT[level])} />
      <Meter
        value={fill}
        lines={CONTEXT_LINES}
        aria-label="Context fill"
        aria-valuetext={contextValueText(fill)}
        className="w-10"
      />
      <span aria-hidden className={cn("tabular-nums", LEVEL_TEXT[level])}>
        {meterNumber(fill)}
        {words ? ` · ${words}` : ""}
      </span>
    </span>
  );
}
