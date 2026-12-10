import { useDroppable } from "@dnd-kit/core";
import { ChevronDown } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { FlowColor } from "../../../src/shared/pipeline.ts";
import type { Stage } from "../api";
import type { DropTarget, Reach } from "../drag";
import { flowBorder, flowText } from "../flowColor";
import { arcLevels, type MetroStop, metroGraph, type Track } from "../metro";
import { DONE } from "../place";

export type Axis = "column" | "row";

/**
 * One Flow as a Metro line (#95): a small stop for each of its Stages and Done, in order, with
 * each stop's Ideas beside it. The main line joins the stops in the Flow's colour; skips and
 * back Routes arc beside it, the back ones dashed. It runs top to bottom (`column`) on a phone
 * and in the panel beside the terminal, and left to right (`row`) on a wide screen, with Route
 * names on the arcs. Each stop takes a dropped chip (#96): while one is dragged, the stops it
 * could land on light up in the line's colour and the others dim.
 */
export function MetroLine({
  lineKey,
  stages,
  color,
  axis,
  count,
  content,
  reach,
}: {
  /** Names the line among the board's lines, for the stops' drop targets. */
  lineKey: string;
  /** The line's Stages, in its Flow's order. */
  stages: Stage[];
  /** Its Flow's colour; null for the Stages on no Flow. */
  color: FlowColor | null;
  axis: Axis;
  /** How many Ideas sit at a stop. */
  count: (stop: string) => number;
  /** What sits beside a stop: its chips, and the Idea queue's new-Idea form. */
  content: (stop: string) => ReactNode;
  /** How a stop looks while a chip is dragged. */
  reach: (target: DropTarget) => Reach;
}) {
  const box = useRef<HTMLDivElement>(null);
  const graph = metroGraph(stages);
  const levels = arcLevels(graph);
  const height = Math.max(-1, ...levels.values()) + 1;
  const drawn = useDrawnTracks(box, graph.tracks, levels, axis, graph.stops.length);
  return (
    <div
      ref={box}
      className={cn(
        "relative flex",
        axis === "row" ? "items-start gap-6 px-2 pb-4" : "flex-col gap-3",
      )}
      style={
        axis === "row"
          ? { paddingTop: ROW.base + height * ROW.step + 16 }
          : { paddingLeft: COLUMN.base + height * COLUMN.step + 4 }
      }
    >
      <LineLayer drawn={drawn} labels={axis === "row"} mainLine={flowText(color)} />
      {graph.stops.map((stop) => (
        <Stop
          key={stop.id}
          stop={stop}
          axis={axis}
          count={count(stop.id)}
          folded={stop.id === DONE}
          drop={{ target: { lineKey, stop: stop.id }, reach, color }}
        >
          {content(stop.id)}
        </Stop>
      ))}
    </div>
  );
}

/** How many Ideas sit at a stop, or on a line. */
export function StopCount({ count }: { count: number }) {
  return (
    <Badge variant="secondary" className="h-4 min-w-4 px-1 text-[10px]">
      {count}
    </Badge>
  );
}

/** Where a stop takes a dropped chip (#96), how it looks while one is dragged, and its line's colour. */
export interface StopDrop {
  target: DropTarget;
  reach: (target: DropTarget) => Reach;
  color: FlowColor | null;
}

/** A stop: its name and count on a pill, with what sits there beside it. */
export function Stop({
  stop,
  axis,
  count,
  folded = false,
  drop,
  children,
}: {
  stop: MetroStop;
  axis: Axis;
  count: number;
  /** Done: its name opens and folds what sits beside it. */
  folded?: boolean;
  /** Where the stop takes a dropped chip; none takes no drop. */
  drop?: StopDrop;
  children: ReactNode;
}) {
  const reach = drop ? drop.reach(drop.target) : "idle";
  const { setNodeRef, isOver } = useDroppable({
    id: `${drop?.target.lineKey ?? ""}:${stop.id}`,
    data: drop?.target,
    disabled: reach !== "reachable",
  });
  const lit = reach === "reachable";
  const marks = {
    "data-reachable": lit ? "" : undefined,
    "data-dimmed": reach === "out" ? "" : undefined,
  };
  const name = (
    <>
      <span className="truncate">{stop.name}</span>
      <StopCount count={count} />
      {folded ? (
        <ChevronDown className="size-3 transition-transform group-data-[state=open]:rotate-180" />
      ) : null}
    </>
  );
  const pill = cn(
    "relative z-10 flex h-7 w-28 shrink-0 items-center justify-between gap-1 rounded-full border-2 bg-background px-2.5 font-medium text-xs transition-colors",
    lit && cn(flowBorder(drop?.color ?? null), "border-solid"),
    lit && isOver && "bg-accent",
  );
  const section = cn(
    "relative flex gap-2 transition-opacity",
    axis === "row" ? "w-40 shrink-0 flex-col items-center" : "items-start",
    reach === "out" && "opacity-40",
  );
  const beside = "grid min-w-0 flex-1 gap-1 self-stretch";
  if (folded) {
    return (
      <Collapsible asChild>
        <section ref={setNodeRef} aria-label={stop.name} className={section}>
          <CollapsibleTrigger
            data-stop={stop.id}
            {...marks}
            className={cn(
              pill,
              "group cursor-pointer border-dashed outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
            )}
          >
            {name}
          </CollapsibleTrigger>
          <CollapsibleContent className={beside}>{children}</CollapsibleContent>
        </section>
      </Collapsible>
    );
  }
  return (
    <section ref={setNodeRef} aria-label={stop.name} className={section}>
      <div data-stop={stop.id} {...marks} className={pill}>
        {name}
      </div>
      <div className={beside}>{children}</div>
    </section>
  );
}

interface Drawn {
  key: string;
  d: string;
  label: { x: number; y: number; room: number } | null;
  line: Track;
}

/** How far an arc bows out from the stops, by its level: across a phone's margin, or up a wide screen. */
const COLUMN = { base: 12, step: 8 };
const ROW = { base: 22, step: 16 };

/** The lines' paths, measured from the stops' pills, again whenever the layout changes. */
function useDrawnTracks(
  box: RefObject<HTMLDivElement | null>,
  lines: Track[],
  levels: Map<Track, number>,
  axis: Axis,
  stopCount: number,
): { paths: Drawn[]; width: number; height: number } {
  const [drawn, setDrawn] = useState<{ paths: Drawn[]; width: number; height: number }>({
    paths: [],
    width: 0,
    height: 0,
  });
  const key = JSON.stringify(lines);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `lines` and the `levels` made from them.
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const pills = new Map<string, { l: number; t: number; r: number; b: number }>();
    for (const element of root.querySelectorAll<HTMLElement>("[data-stop]")) {
      const r = element.getBoundingClientRect();
      pills.set(element.dataset.stop ?? "", {
        l: r.left - base.left,
        t: r.top - base.top,
        r: r.right - base.left,
        b: r.bottom - base.top,
      });
    }
    const paths = lines.flatMap((line, index): Drawn[] => {
      const a = pills.get(line.from);
      const b = pills.get(line.to);
      if (!a || !b) return [];
      const level = levels.get(line) ?? 0;
      const path =
        axis === "column" ? columnPath(line, a, b, level) : rowPath(line, a, b, level);
      return [{ key: `${index}`, ...path, line }];
    });
    setDrawn({ paths, width: root.scrollWidth, height: root.scrollHeight });
  }, [box, key, axis]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: measure again when stops change.
  useLayoutEffect(measure, [measure, stopCount]);
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const child of root.children) observer.observe(child);
    return () => observer.disconnect();
  }, [box, measure]);
  return drawn;
}

type Box = { l: number; t: number; r: number; b: number };

/** Top to bottom: the main line runs down the pills' middle; arcs bow out to the left. */
function columnPath(line: Track, a: Box, b: Box, level: number) {
  if (line.kind === "main") {
    const x = (a.l + a.r) / 2;
    return { d: `M${x},${a.b} L${x},${b.t}`, label: null };
  }
  const side = Math.min(a.l, b.l) - (COLUMN.base + level * COLUMN.step) / 0.75;
  const ay = (a.t + a.b) / 2;
  const by = (b.t + b.b) / 2;
  return {
    d: `M${a.l},${ay} C${side},${ay} ${side},${by} ${b.l - 2},${by}`,
    label: null,
  };
}

/** Left to right: the main line joins the pills' sides; arcs bow up, carrying their names. */
function rowPath(line: Track, a: Box, b: Box, level: number) {
  const ay = (a.t + a.b) / 2;
  if (line.kind === "main") {
    return {
      d: `M${a.r},${ay} L${b.l},${(b.t + b.b) / 2}`,
      label: line.name ? { x: (a.r + b.l) / 2, y: ay - 10, room: b.l - a.r } : null,
    };
  }
  // A cubic with both handles at one height peaks three quarters of the way to them.
  const apex = Math.min(a.t, b.t) - (ROW.base + level * ROW.step);
  const handle = Math.min(a.t, b.t) - (ROW.base + level * ROW.step) / 0.75;
  const ax = (a.l + a.r) / 2;
  const bx = (b.l + b.r) / 2;
  return {
    d: `M${ax},${a.t} C${ax},${handle} ${bx},${handle} ${bx},${b.t - 2}`,
    label: line.name ? { x: (ax + bx) / 2, y: apex, room: Math.abs(bx - ax) - 16 } : null,
  };
}

/** A name cut to the room it has, at about 6px a character. */
function clipped(name: string, room: number): string {
  const most = Math.max(3, Math.floor(room / 6));
  return name.length <= most ? name : `${name.slice(0, most - 1)}…`;
}

/** The lines, under the stops. The one hand-rolled piece of the line, in shadcn's tokens. */
function LineLayer({
  drawn,
  labels,
  mainLine,
}: {
  drawn: { paths: Drawn[]; width: number; height: number };
  labels: boolean;
  /** The class that colours the main line, up to Done, which stays uncoloured. */
  mainLine: string;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 overflow-visible text-muted-foreground"
      width={drawn.width}
      height={drawn.height}
    >
      <defs>
        <marker
          id="metro-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
        </marker>
      </defs>
      {drawn.paths.map(({ key, d, label, line }) => (
        <g
          key={key}
          className={
            line.kind !== "main" ? undefined : line.to === DONE ? "text-border" : mainLine
          }
        >
          <path
            d={d}
            data-line-kind={line.kind}
            fill="none"
            stroke="currentColor"
            strokeWidth={line.kind === "main" ? 3 : 1.5}
            strokeDasharray={line.kind === "back" ? "5 4" : undefined}
            markerEnd={line.kind === "main" ? undefined : "url(#metro-arrow)"}
          />
          {labels && label ? (
            <text
              x={label.x}
              y={label.y}
              data-line-name={line.name}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-muted-foreground text-[10px]"
              style={{
                paintOrder: "stroke",
                stroke: "var(--background)",
                strokeWidth: 4,
              }}
            >
              <title>{line.name}</title>
              {clipped(`${line.kind === "back" ? "↩ " : ""}${line.name}`, label.room)}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}
