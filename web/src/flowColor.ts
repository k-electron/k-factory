/**
 * The classes that draw a Flow's colour (#95): its dot, and its line. Written out in full so
 * that Tailwind finds them; the colours are the theme's --flow tokens.
 */
import type { FlowColor } from "../../src/shared/pipeline.ts";

/** A dot filled with the Flow's colour; a ring for the Stages on no Flow. */
export function flowDot(color: FlowColor | null): string {
  return color === null ? "border border-muted-foreground" : DOT[color];
}

/** The Flow's colour as the text colour, which the line draws with. */
export function flowText(color: FlowColor | null): string {
  return color === null ? "text-border" : TEXT[color];
}

const DOT: Record<FlowColor, string> = {
  blue: "bg-flow-blue",
  purple: "bg-flow-purple",
  amber: "bg-flow-amber",
  red: "bg-flow-red",
  green: "bg-flow-green",
  teal: "bg-flow-teal",
  pink: "bg-flow-pink",
};

const TEXT: Record<FlowColor, string> = {
  blue: "text-flow-blue",
  purple: "text-flow-purple",
  amber: "text-flow-amber",
  red: "text-flow-red",
  green: "text-flow-green",
  teal: "text-flow-teal",
  pink: "text-flow-pink",
};
