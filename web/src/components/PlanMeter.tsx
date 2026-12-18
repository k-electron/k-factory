import { ChartNoAxesColumn } from "lucide-react";
import { useEffect, useState } from "react";
import { AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import type { PlanUsage } from "../../../src/shared/api.ts";
import { planAt } from "../../../src/shared/plan.ts";
import { timeWords } from "../ago";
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
import { Figure } from "./Figure";
import { levelOf, levelTone, Meter, MeterPopover } from "./Meter";
import { PageNotice } from "./PageNotice";
import { SETTLE_MS } from "./presence";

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
  const current = usePlanNow(plan);
  const shown = fullerWindow(current);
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
      <PlanUsageDetail plan={current} />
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
  ].filter((shown): shown is ShownWindow => !!shown);
  return (
    <div className="grid gap-3">
      {windows.map((shown) => (
        <WindowRow key={shown.name} shown={shown} />
      ))}
      {plan.readAt !== null ? (
        <p className="text-muted-foreground">Read {timeWords(plan.readAt, Date.now())}</p>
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
      <Figure
        unit={shown.name}
        value={`${value}%`}
        tone={levelTone(levelOf(value, PLAN_LINES))}
        rest={words ? `· ${words}` : undefined}
      />
      <p className="text-muted-foreground">{resetWords(shown.window.resetsAt)}</p>
    </div>
  );
}

/**
 * The notice while a Session is Limited (ticket 168, design language 3.2): until when, in the
 * attention colour, since work waits rather than fails. A page notice for the TopBar's slot,
 * it goes by itself once its reset time passes.
 */
export function LimitedNotice({
  plan,
  outranked = false,
}: {
  plan: PlanUsage;
  /** Another notice of its place wins, as Home's failed Update does (ticket 176). */
  outranked?: boolean;
}) {
  const limited = usePlanNow(plan).limited;
  return (
    <PageNotice
      about={limited ? limitedWords(limited.until) : null}
      outranked={outranked}
      role="status"
    >
      {(title) => (
        <>
          <ChartNoAxesColumn />
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>
            A Session stopped on your plan's usage limit. Sessions can go on once it
            resets.
          </AlertDescription>
        </>
      )}
    </PageNotice>
  );
}
