import { ChartNoAxesColumn } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { PlanUsage, UsageWindow } from "../../../src/shared/api.ts";
import { planAt } from "../../../src/shared/plan.ts";
import { ago } from "../ago";
import {
  fullerWindow,
  limitedWords,
  nextPlanChange,
  PLAN_LINES,
  planValueText,
  planWords,
  resetWords,
  type ShownWindow,
} from "../meters";
import { LEVEL_TEXT, levelOf, Meter, MeterPopover } from "./Meter";

/**
 * How far past a moment the page waits for it to be over: a reset it redraws at, or a fade it
 * unmounts after. A behaviour timing, not a motion token (design language 1.6).
 */
const SETTLE_MS = 50;

/** The `close` motion token's length, as the page has it: shorter under reduced motion. */
function closeDuration(): number {
  const style = getComputedStyle(document.documentElement);
  return Number.parseFloat(style.getPropertyValue("--motion-close-duration")) || 0;
}

/**
 * The plan as it stands now (ticket 168), drawn again when a window or a limit resets, so a
 * page left open never shows either past its time.
 */
export function usePlanNow(plan: PlanUsage): PlanUsage {
  const [now, setNow] = useState(() => Date.now());
  const next = nextPlanChange(plan, now);
  useEffect(() => {
    if (next === null) return;
    // Past the reset, so `planAt` has dropped it when this draws.
    const timer = setTimeout(() => setNow(Date.now()), next - Date.now() + SETTLE_MS);
    return () => clearTimeout(timer);
  }, [next]);
  return planAt(plan, Math.max(now, Date.now()));
}

/**
 * The plan's usage in a TopBar (ticket 168): its fuller window, as "5h 62%" or "Week 80%",
 * with both windows a tap away. Nothing shows before any reading, or on a plan with no
 * limits; nor below `from`, where a page leaves it to another meter's detail.
 */
export function PlanMeter({
  plan,
  from = 0,
  compact = false,
}: {
  plan: PlanUsage;
  from?: number;
  /** Its icon and number only, beside another meter in a crowded TopBar. */
  compact?: boolean;
}) {
  const now = usePlanNow(plan);
  const shown = fullerWindow(now);
  if (!shown) return null;
  const value = Math.round(shown.window.usedPercentage);
  if (value < from) return null;
  return (
    <MeterPopover
      icon={ChartNoAxesColumn}
      label="Plan usage"
      value={value}
      lines={PLAN_LINES}
      valueText={planValueText(shown)}
      unit={shown.name}
      compact={compact}
    >
      <PopoverHeader>
        <PopoverTitle>Plan usage</PopoverTitle>
      </PopoverHeader>
      <PlanUsageDetail plan={now} />
    </MeterPopover>
  );
}

/**
 * Both of the plan's windows, each with its meter, words and reset time, then how old the
 * reading is and, while a Session is Limited, until when. Expects the plan as it stands now.
 */
export function PlanUsageDetail({ plan }: { plan: PlanUsage }) {
  const windows: ShownWindow[] = [
    plan.fiveHour && { name: "5h" as const, window: plan.fiveHour },
    plan.sevenDay && { name: "Week" as const, window: plan.sevenDay },
  ].filter((shown): shown is { name: "5h" | "Week"; window: UsageWindow } => !!shown);
  return (
    <div className="grid gap-3">
      {windows.map((shown) => (
        <WindowRow key={shown.name} shown={shown} />
      ))}
      {plan.readAt !== null ? (
        <p className="text-muted-foreground">Read {ago(plan.readAt, Date.now())}</p>
      ) : null}
      {plan.limited ? (
        <p className="text-status-attention">{limitedWords(plan.limited.until)}</p>
      ) : null}
    </div>
  );
}

function WindowRow({ shown }: { shown: ShownWindow }) {
  const value = Math.round(shown.window.usedPercentage);
  const words = planWords(value);
  return (
    <div className="grid gap-1.5">
      <Meter
        value={value}
        lines={PLAN_LINES}
        aria-label="Plan usage"
        aria-valuetext={planValueText(shown)}
      />
      <p className={LEVEL_TEXT[levelOf(value, PLAN_LINES)]}>
        {shown.name} {value}%{words ? ` · ${words}` : ""}
      </p>
      <p className="text-muted-foreground">{resetWords(shown.window.resetsAt)}</p>
    </div>
  );
}

/**
 * The notice while a Session is Limited (ticket 168, design language 3.2): until when, in the
 * attention colour, since work waits rather than fails. It floats under the TopBar over the
 * content, so nothing shifts, slides in as it arrives and fades as it goes, once its reset
 * time passes.
 */
export function LimitedNotice({ plan }: { plan: PlanUsage }) {
  const limited = usePlanNow(plan).limited;
  const until = limited ? limitedWords(limited.until) : null;
  // What showed last, kept while it fades out.
  const [kept, setKept] = useState(until);
  const leaving = until === null && kept !== null;
  useEffect(() => {
    if (until !== null) setKept(until);
  }, [until]);
  useEffect(() => {
    if (!leaving) return;
    // Gone once its fade at `close` has run.
    const timer = setTimeout(() => setKept(null), closeDuration() + SETTLE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  const title = until ?? kept;
  if (title === null) return null;
  return (
    <Alert
      role="status"
      data-state={leaving ? "closed" : "open"}
      className={cn(
        "absolute inset-x-2 top-full z-20 mt-2 w-auto border-status-attention text-status-attention shadow-md duration-(--motion-open-duration) ease-(--motion-open-easing)",
        leaving
          ? "fade-out-0 animate-out duration-(--motion-close-duration) ease-(--motion-close-easing)"
          : "fade-in-0 slide-in-from-top-2 animate-in",
      )}
    >
      <ChartNoAxesColumn />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        A Session stopped on your plan's usage limit. Sessions can go on once it resets.
      </AlertDescription>
    </Alert>
  );
}
