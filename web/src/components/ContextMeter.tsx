import { ChartNoAxesColumn, Gauge } from "lucide-react";
import { PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { ContextReading, PlanUsage } from "../../../src/shared/api.ts";
import { timeWords } from "../ago";
import {
  CONTEXT_LINES,
  contextFill,
  contextValueText,
  contextWords,
  fullerWindow,
  PLAN_LINES,
} from "../meters";
import { Figure } from "./Figure";
import {
  LEVEL_TEXT,
  levelOf,
  levelTone,
  Meter,
  MeterPopover,
  meterNumber,
} from "./Meter";
import { PlanMeter, PlanUsageDetail, usePlanNow } from "./PlanMeter";

/** Tokens in short, "84K", since a thousand tokens means little (design language 1.8). */
const TOKENS = new Intl.NumberFormat("en-US", { notation: "compact" });

/**
 * A Session's meters in its TopBar: context fill, and the plan's usage beside it once it passes
 * its first line, short (ticket 168). On a phone, while both show, context fill goes short too,
 * its icon and number, so the Idea's name keeps at least half the bar (ticket 262).
 */
export function SessionMeters({
  reading,
  plan,
  model,
  phone,
}: {
  reading: ContextReading | null;
  plan: PlanUsage;
  model: string | undefined;
  phone: boolean;
}) {
  const shown = fullerWindow(usePlanNow(plan));
  const planShows =
    !!shown && Math.round(shown.window.usedPercentage) >= PLAN_LINES.attention;
  return (
    <>
      <ContextMeter
        reading={reading}
        plan={plan}
        model={model}
        compact={phone && planShows}
      />
      <PlanMeter plan={plan} from={PLAN_LINES.attention} compact />
    </>
  );
}

/**
 * A Session's context fill in its TopBar (ticket 167), in the terminal and the Chat view
 * alike. A tap opens the detail: the tokens against the whole window, how old the reading is,
 * the Session's model (ticket 262) and the plan's usage.
 */
export function ContextMeter({
  reading,
  plan,
  model,
  compact = false,
}: {
  reading: ContextReading | null;
  plan: PlanUsage;
  model?: string;
  /** Its icon and number only, beside the plan's meter in a phone's TopBar. */
  compact?: boolean;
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
      compact={compact}
    >
      <PopoverHeader>
        <PopoverTitle>Context fill</PopoverTitle>
      </PopoverHeader>
      {model ? <p className="text-muted-foreground">Model: {model}</p> : null}
      {reading ? (
        <div className="grid gap-1.5">
          <Meter
            value={fill}
            lines={CONTEXT_LINES}
            aria-label="Context fill"
            aria-valuetext={contextValueText(fill)}
          />
          <Figure
            value={meterNumber(fill)}
            tone={levelTone(levelOf(fill, CONTEXT_LINES))}
            rest={`of the window${words ? ` · ${words}` : ""}`}
          />
          <Figure
            value={TOKENS.format(reading.tokens)}
            rest={`of ${TOKENS.format(reading.windowSize)} tokens`}
          />
          <p className="text-muted-foreground">
            Read {timeWords(reading.readAt, Date.now())}
          </p>
        </div>
      ) : (
        <p className="text-muted-foreground">
          No reading yet. It shows once Claude Code has replied.
        </p>
      )}
      <PlanSection plan={plan} />
    </MeterPopover>
  );
}

/** The account's plan usage under the Session's own numbers; nothing before any reading. */
function PlanSection({ plan }: { plan: PlanUsage }) {
  const current = usePlanNow(plan);
  if (current.fiveHour === null && current.sevenDay === null) return null;
  return (
    <>
      <Separator />
      <p className="flex items-center gap-1.5 font-medium">
        <ChartNoAxesColumn aria-hidden className="size-4" /> Plan usage
      </p>
      <PlanUsageDetail plan={current} />
    </>
  );
}

/**
 * Context fill where it sits in a row (ticket 167): the Idea sheet's Session row and beside a
 * Route that continues the Session, as ticks (ticket 838). Its words show once it passes its
 * first line.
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
        variant="ticks"
      />
      <span aria-hidden className={LEVEL_TEXT[level]}>
        {meterNumber(fill)}
        {words ? ` · ${words}` : ""}
      </span>
    </span>
  );
}
