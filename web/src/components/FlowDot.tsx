import { cn } from "@/lib/utils";
import type { FlowColor } from "../../../src/shared/pipeline.ts";
import { flowDot } from "../flowColor";

/** A Flow's colour as a small dot, beside words that name the Flow. */
export function FlowDot({ color }: { color: FlowColor | null }) {
  return (
    <span
      aria-hidden
      data-flow-dot
      className={cn("size-2 shrink-0 rounded-full", flowDot(color))}
    />
  );
}
