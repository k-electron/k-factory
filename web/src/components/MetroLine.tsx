import { useDroppable } from "@dnd-kit/core";
import { ChevronRight } from "lucide-react";
import {
  type CSSProperties,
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
import { stagger, useFirstDraw } from "../decoration";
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
 * could land on light up in the line's colour and glow softly in it, and the others dim
 * (ticket 241). On its first draw the line draws in: its Stops rise from the first to Done, 40 ms
 * apart, and each segment grows along the line as its Stop rises (design language 1.6 and 3.12).
 */
export function MetroLine({
  lineKey,
  stages,
  color,
  axis,
  count,
  content,
  reach,
  doneOpen,
  drawIn,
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
  /** Whether Done is open, and how the Owner opens or folds it. */
  doneOpen: Fold;
  /**
   * Whether the line draws in when it first shows: on a Workspace's first draw, or a Flow tab
   * shown for the first time. Read once, so a refresh or a Move never draws it in again.
   */
  drawIn: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [entering] = useState(drawIn);
  const drawingIn = useFirstDraw() && entering;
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
      <LineLayer
        drawn={drawn}
        labels={axis === "row"}
        mainLine={flowText(color)}
        grow={
          drawingIn
            ? { axis, order: new Map(graph.stops.map((stop, index) => [stop.id, index])) }
            : undefined
        }
      />
      {graph.stops.map((stop, index) => (
        <Stop
          key={stop.id}
          stop={stop}
          axis={axis}
          entrance={drawingIn ? index : undefined}
          count={count(stop.id)}
          fold={stop.id === DONE ? doneOpen : undefined}
          drop={{ target: { lineKey, stop: stop.id }, reach, color }}
        >
          {content(stop.id)}
        </Stop>
      ))}
    </div>
  );
}

/** How many Ideas sit at a stop, or on a line: it labels a name, so it is muted whole (1.8). */
export function StopCount({ count }: { count: number }) {
  return (
    <Badge
      variant="secondary"
      className="h-4 min-w-4 px-1 text-muted-foreground text-xs leading-none"
    >
      {count}
    </Badge>
  );
}

/** Where a stop takes a dropped chip (#96), how it looks while one is dragged, and its line's colour. */
interface StopDrop {
  target: DropTarget;
  reach: (target: DropTarget) => Reach;
  color: FlowColor | null;
}

/** Whether a folded stop is open, and the Owner's tap that opens or folds it. */
export interface Fold {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A stop: its name and count on a pill, with what sits there beside it. */
export function Stop({
  stop,
  axis,
  entrance,
  count,
  fold,
  drop,
  well = false,
  children,
}: {
  stop: MetroStop;
  axis: Axis;
  /** Its place on a line drawing in: it rises after the Stops before it. None stays put. */
  entrance?: number;
  count: number;
  /** Done: its name opens and folds what sits beside it. */
  fold?: Fold;
  /** Where the stop takes a dropped chip; none takes no drop. */
  drop?: StopDrop;
  /**
   * The Idea queue on a one-column board (ticket 517): one full-width well, its pill on top and
   * what sits there under it, at the full width.
   */
  well?: boolean;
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
  // The pill and what sits beside it rise together; the Stop itself stays for the glide.
  const rise =
    entrance === undefined
      ? {}
      : {
          "data-entrance": `stop:${stop.id}`,
          className: "decor-rise",
          style: stagger(entrance),
        };
  // Soft light in the Flow's colour behind a Stop a held chip can reach; it fades by opacity.
  const glow = (
    <span
      aria-hidden
      data-slot="reach-glow"
      data-on={lit ? "" : undefined}
      className={cn(
        "decor-glow top-0 h-7 w-28",
        axis === "row" ? "left-1/2 -translate-x-1/2" : "left-0",
      )}
      style={
        drop?.color
          ? ({ "--decor-glow-colour": `var(--flow-${drop.color})` } as CSSProperties)
          : undefined
      }
    />
  );
  const name = (
    <>
      <span className="truncate">{stop.name}</span>
      <StopCount count={count} />
      {fold ? (
        <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
      ) : null}
    </>
  );
  const pill = cn(
    "relative z-10 flex h-7 w-28 shrink-0 items-center justify-between gap-1 rounded-full border-2 bg-background px-2.5 font-medium text-xs transition-colors",
    lit && cn(flowBorder(drop?.color ?? null), "border-solid"),
    lit && isOver && "bg-accent",
    // The well spans the board, so its pill grows to say its whole name (ticket 517).
    well && "w-auto min-w-28 self-start",
  );
  const section = cn(
    "relative flex gap-2 transition-opacity",
    well
      ? "flex-col items-stretch rounded-lg bg-shade-inset p-2"
      : axis === "row"
        ? "w-40 shrink-0 flex-col items-center"
        : "items-start",
    reach === "out" && "opacity-40",
  );
  const beside = "grid min-w-0 flex-1 gap-1 self-stretch";
  // A stop glides as one when the board moves it, carrying its chips (ticket 188).
  const glide = `stop:${drop?.target.lineKey ?? "queue"}:${stop.id}`;
  if (fold) {
    return (
      <Collapsible asChild open={fold.open} onOpenChange={fold.onOpenChange}>
        <section
          ref={setNodeRef}
          aria-label={stop.name}
          data-glide={glide}
          className={section}
        >
          {glow}
          {/* On touch the trigger reaches 8 px past the pill each way, a 44 px target, while
              the pill keeps the line's size (ticket 175). */}
          <CollapsibleTrigger
            {...rise}
            className={cn(
              "group relative z-10 shrink-0 cursor-pointer rounded-full outline-none pointer-coarse:-my-2 pointer-coarse:py-2",
              well && "self-start",
              rise.className,
            )}
          >
            <span
              data-stop={stop.id}
              {...marks}
              className={cn(
                pill,
                "border-dashed group-hover:bg-accent group-focus-visible:border-ring group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50",
              )}
            >
              {name}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent {...rise} className={cn(beside, rise.className)}>
            {children}
          </CollapsibleContent>
        </section>
      </Collapsible>
    );
  }
  return (
    <section
      ref={setNodeRef}
      aria-label={stop.name}
      data-glide={glide}
      className={section}
    >
      {glow}
      <div data-stop={stop.id} {...marks} {...rise} className={cn(pill, rise.className)}>
        {name}
      </div>
      <div {...rise} className={cn(beside, rise.className)}>
        {children}
      </div>
    </section>
  );
}

interface Drawn {
  key: string;
  d: string;
  label: { x: number; y: number; room: number } | null;
  line: Track;
}

/** One measured drawing of the lines: their paths and the box they are drawn in. */
interface Drawing {
  paths: Drawn[];
  width: number;
  height: number;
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
): Drawing {
  const [drawn, setDrawn] = useState<Drawing>({
    paths: [],
    width: 0,
    height: 0,
  });
  const key = JSON.stringify(lines);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `lines` and the `levels` made from them.
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const pills = new Map<string, { l: number; t: number; r: number; b: number }>();
    for (const element of root.querySelectorAll<HTMLElement>("[data-stop]")) {
      // By layout, not by what is drawn: a stop may be part way through a glide (ticket 188).
      const { left, top } = placeIn(root, element);
      pills.set(element.dataset.stop ?? "", {
        l: left,
        t: top,
        r: left + element.offsetWidth,
        b: top + element.offsetHeight,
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

/** Where `element` sits in `root` by layout, whatever transforms are drawn on the way. */
function placeIn(root: HTMLElement, element: HTMLElement): { left: number; top: number } {
  let left = 0;
  let top = 0;
  let at: HTMLElement | null = element;
  while (at && at !== root) {
    left += at.offsetLeft;
    top += at.offsetTop;
    at = at.offsetParent as HTMLElement | null;
  }
  return { left, top };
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

/**
 * The lines, under the stops. When the stops move, the old lines fade out as the new ones fade
 * in, over the time the stops take to glide there (ticket 188).
 */
function LineLayer({
  drawn,
  labels,
  mainLine,
  grow,
}: {
  drawn: Drawing;
  labels: boolean;
  /** The class that colours the main line, up to Done, which stays uncoloured. */
  mainLine: string;
  /** While the line draws in: its axis, and each Stop's place, for when its segments grow. */
  grow?: Grow;
}) {
  const last = useRef(drawn);
  const [fading, setFading] = useState<{ gone: Drawing; turn: number }>();
  const turn = useRef(0);
  useLayoutEffect(() => {
    const was = last.current;
    last.current = drawn;
    if (was.paths.length === 0 || sameLines(was, drawn)) return;
    turn.current += 1;
    setFading({ gone: was, turn: turn.current });
  }, [drawn]);
  return (
    <>
      {fading ? (
        <Lines
          key={`gone-${fading.turn}`}
          drawn={fading.gone}
          grow={undefined}
          labels={labels}
          mainLine={mainLine}
          fade="out"
          onFaded={() =>
            setFading((now) => (now?.turn === fading.turn ? undefined : now))
          }
        />
      ) : null}
      <Lines
        key={`lines-${turn.current}`}
        drawn={drawn}
        grow={grow}
        labels={labels}
        mainLine={mainLine}
        fade={turn.current > 0 ? "in" : undefined}
      />
    </>
  );
}

function sameLines(a: Drawing, b: Drawing): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Each cross-fade's half, on the opening motion the stops glide with. */
const FADE = {
  in: "motion-fade-in var(--motion-open-duration) var(--motion-open-easing) both",
  out: "motion-fade-out var(--motion-open-duration) var(--motion-open-easing) both",
};

/** How a line drawing in grows: along its axis, each segment as the Stop it leaves rises. */
interface Grow {
  axis: Axis;
  order: Map<string, number>;
}

/** A segment's entrance: it grows from its start along the line, after its Stop's delay. */
function growing(grow: Grow | undefined, line: Track, key: string) {
  if (!grow) return {};
  const from = Math.min(grow.order.get(line.from) ?? 0, grow.order.get(line.to) ?? 0);
  return {
    "data-entrance": `segment:${key}`,
    className: grow.axis === "column" ? "decor-grow-y" : "decor-grow-x",
    // The growth is measured from the segment's own box, not the drawing's.
    style: { ...stagger(from), transformBox: "fill-box" },
  } as const;
}

/** One drawing of the lines. The one hand-rolled piece of the line, in shadcn's tokens. */
function Lines({
  drawn,
  labels,
  mainLine,
  grow,
  fade,
  onFaded,
}: {
  drawn: Drawing;
  labels: boolean;
  mainLine: string;
  grow: Grow | undefined;
  fade?: "in" | "out";
  onFaded?: () => void;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 overflow-visible text-muted-foreground"
      width={drawn.width}
      height={drawn.height}
      style={fade ? { animation: FADE[fade] } : undefined}
      onAnimationEnd={onFaded}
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
            {...growing(grow, line, key)}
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
              className="fill-muted-foreground text-xs"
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
