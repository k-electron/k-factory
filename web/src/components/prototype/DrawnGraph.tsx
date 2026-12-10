/**
 * PROTOTYPE (#76, throwaway): three variants of a drawn graph of Stages, with Routes as arrows and
 * Idea cards dragged between Stages, on the existing Workspace page and in the panel beside the
 * terminal, switched by `?variant=A|B|C`. Moves are kept in memory only, so nothing reaches the
 * server; the log at the bottom shows what each drop would have done.
 *
 * Drop rules (ADR 0009): a drop on a Stage that the Idea's Stage has a Route to takes that Route;
 * any other drop is a plain Move. Touch drags start with press-and-hold; a mouse drags at once.
 */
import { Check, CornerUpLeft, GripVertical } from "lucide-react";
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AppState, Idea, Stage, Workspace } from "../../api";
import { useIsWide } from "../../hooks";
import { DONE, IDEA_QUEUE } from "../../place";
import { PrototypeSwitcher } from "./PrototypeSwitcher";

export const VARIANTS = [
  { key: "A", name: "Flow graph" },
  { key: "B", name: "Metro line" },
  { key: "C", name: "Focus and targets" },
];

type Place = string; // a Stage id, IDEA_QUEUE or DONE

interface Node {
  id: Place;
  name: string;
}

interface Edge {
  from: Place;
  to: Place;
  name: string;
  back: boolean;
}

interface LogLine {
  title: string;
  from: string;
  to: string;
  via: string | null;
}

function placeOf(idea: Idea): Place {
  if (idea.doneAt !== null) return DONE;
  return idea.stageId ?? IDEA_QUEUE;
}

function graphOf(stages: Stage[]): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [
    { id: IDEA_QUEUE, name: "Idea queue" },
    ...stages.map((s) => ({ id: s.id, name: s.name })),
    { id: DONE, name: "Done" },
  ];
  const order = new Map(nodes.map((n, i) => [n.id, i]));
  const edges: Edge[] = [];
  if (stages[0])
    edges.push({ from: IDEA_QUEUE, to: stages[0].id, name: "", back: false });
  for (const stage of stages) {
    for (const route of stage.routes) {
      const to = route.toStageId ?? DONE;
      edges.push({
        from: stage.id,
        to,
        name: route.name,
        back: (order.get(to) ?? 0) < (order.get(stage.id) ?? 0),
      });
    }
  }
  return { nodes, edges };
}

/** The Ideas of one Workspace, moved in memory, with a log of what each drop did. */
function useLocalMoves(state: AppState, workspace: Workspace) {
  const ideas = state.ideas.filter((i) => i.workspaceId === workspace.id);
  const [places, setPlaces] = useState<Record<string, Place>>({});
  const [log, setLog] = useState<LogLine[]>([]);
  const where = (idea: Idea) => places[idea.id] ?? placeOf(idea);
  const { nodes, edges } = graphOf(state.stages);
  const nameOf = (p: Place) => nodes.find((n) => n.id === p)?.name ?? p;
  const drop = (ideaId: string, to: Place) => {
    const idea = ideas.find((i) => i.id === ideaId);
    if (!idea) return;
    const from = where(idea);
    if (from === to) return;
    const route = edges.find((e) => e.from === from && e.to === to);
    setPlaces((p) => ({ ...p, [ideaId]: to }));
    setLog((l) =>
      [
        {
          title: idea.title,
          from: nameOf(from),
          to: nameOf(to),
          via: route ? route.name || "Route" : null,
        },
        ...l,
      ].slice(0, 4),
    );
  };
  const routeTargets = (from: Place) =>
    new Set(edges.filter((e) => e.from === from).map((e) => e.to));
  return { ideas, where, drop, log, nodes, edges, routeTargets, nameOf };
}

type Moves = ReturnType<typeof useLocalMoves>;

interface DragState {
  ideaId: string;
  title: string;
  from: Place;
  x: number;
  y: number;
  over: Place | null;
}

const HOLD_MS = 350;

/** The drop target under a point, if any. */
function overAt(x: number, y: number): Place | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const target = (el as HTMLElement).closest<HTMLElement>("[data-drop]");
    if (target) return target.dataset.drop ?? null;
  }
  return null;
}

/** Pointer-driven drag: press-and-hold on touch, a small move with a mouse. */
function useDrag(moves: Moves) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  // While dragging on touch, stop the page from scrolling under the finger.
  useEffect(() => {
    const stop = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault();
    };
    document.addEventListener("touchmove", stop, { passive: false });
    return () => document.removeEventListener("touchmove", stop);
  }, []);

  const start = useCallback(
    (idea: Idea, from: Place) => (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      const touch = event.pointerType !== "mouse";
      const x0 = event.clientX;
      const y0 = event.clientY;
      const el = event.currentTarget;
      let started = false;
      let timer: number | undefined;
      const begin = (x: number, y: number) => {
        started = true;
        navigator.vibrate?.(10);
        el.setPointerCapture?.(event.pointerId);
        setDrag({ ideaId: idea.id, title: idea.title, from, x, y, over: overAt(x, y) });
      };
      if (touch) timer = window.setTimeout(() => begin(x0, y0), HOLD_MS);
      const move = (e: PointerEvent) => {
        const far = Math.hypot(e.clientX - x0, e.clientY - y0);
        if (!started) {
          if (touch && far > 8) cleanup();
          else if (!touch && far > 4) begin(e.clientX, e.clientY);
          return;
        }
        setDrag(
          (d) =>
            d && { ...d, x: e.clientX, y: e.clientY, over: overAt(e.clientX, e.clientY) },
        );
      };
      const up = (e: PointerEvent) => {
        if (started) {
          const over = overAt(e.clientX, e.clientY);
          if (over) moves.drop(idea.id, over);
          setDrag(null);
        }
        cleanup();
      };
      const cleanup = () => {
        window.clearTimeout(timer);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
      };
      const cancel = () => {
        setDrag(null);
        cleanup();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
    },
    [moves],
  );
  return { drag, start };
}

type Drag = ReturnType<typeof useDrag>;

/** How a drop target looks while a card is in the air. */
function targetLook(drag: DragState | null, moves: Moves, place: Place) {
  if (!drag || drag.from === place) return "";
  const route = moves.routeTargets(drag.from).has(place);
  const over = drag.over === place;
  if (route) return over ? "ring-2 ring-primary bg-primary/10" : "ring-2 ring-primary/50";
  return over ? "ring-2 ring-dashed ring-muted-foreground bg-muted" : "opacity-70";
}

function DragGhost({ drag, moves }: { drag: DragState | null; moves: Moves }) {
  if (!drag) return null;
  const edge = drag.over
    ? moves.edges.find((e) => e.from === drag.from && e.to === drag.over)
    : undefined;
  const hint = !drag.over
    ? "Drop on a Stage"
    : drag.over === drag.from
      ? "Stays here"
      : edge
        ? edge.name
          ? `${edge.name} → ${moves.nameOf(drag.over)}`
          : drag.over === DONE
            ? "Finish (its Route)"
            : `Next: ${moves.nameOf(drag.over)} (its Route)`
        : `Move to ${moves.nameOf(drag.over)}`;
  return (
    <div
      className="pointer-events-none fixed z-50 w-56 -translate-x-1/2 -translate-y-[110%]"
      style={{ left: drag.x, top: drag.y }}
    >
      <Card className="rotate-2 scale-105 gap-1 p-3 shadow-xl">
        <div className="font-medium text-sm leading-snug">{drag.title}</div>
        <div className="text-muted-foreground text-xs">{hint}</div>
      </Card>
    </div>
  );
}

function MoveLog({ moves }: { moves: Moves }) {
  return (
    <div className="grid gap-1 rounded-lg border border-dashed p-2 text-xs">
      <div className="font-medium text-muted-foreground">
        Prototype: moves stay in this page
      </div>
      {moves.log.length === 0 ? (
        <div className="text-muted-foreground">Drag a card onto a Stage.</div>
      ) : (
        moves.log.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a throwaway log
          <div key={i}>
            {l.title}: {l.from} → {l.to}{" "}
            {l.via ? (
              <Badge variant="secondary">{l.via}</Badge>
            ) : (
              <Badge variant="outline">plain move</Badge>
            )}
            <span className="text-muted-foreground"> · would open its Session</span>
          </div>
        ))
      )}
    </div>
  );
}

function DragCard({
  idea,
  place,
  drag,
  compact = false,
}: {
  idea: Idea;
  place: Place;
  drag: Drag;
  compact?: boolean;
}) {
  const lifted = drag.drag?.ideaId === idea.id;
  return (
    <button
      type="button"
      onPointerDown={drag.start(idea, place)}
      onContextMenu={(e) => e.preventDefault()}
      data-idea={idea.title}
      className={cn(
        "flex w-full touch-pan-y select-none items-center gap-1 rounded-lg border bg-card text-left shadow-xs transition-opacity",
        compact ? "px-2 py-1 text-xs" : "px-2 py-2 text-sm",
        lifted && "opacity-30",
      )}
      style={{ WebkitTouchCallout: "none" }}
    >
      <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 leading-snug wrap-anywhere">{idea.title}</span>
    </button>
  );
}

/* ---------- edges, measured from the nodes' boxes ---------- */

interface Drawn {
  key: string;
  d: string;
  label: { x: number; y: number } | null;
  edge: Edge;
}

function useEdgePaths(
  box: RefObject<HTMLDivElement | null>,
  edges: Edge[],
  nodes: Node[],
  axis: "row" | "column",
  tick: unknown,
  arcsLeft = false,
) {
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const rect = (id: Place) => {
      const el = root.querySelector<HTMLElement>(`[data-node="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        l: r.left - base.left,
        t: r.top - base.top,
        r: r.right - base.left,
        b: r.bottom - base.top,
      };
    };
    const index = new Map(nodes.map((n, i) => [n.id, i]));
    const out: Drawn[] = [];
    edges.forEach((edge, k) => {
      const a = rect(edge.from);
      const b = rect(edge.to);
      if (!a || !b) return;
      const span = Math.abs((index.get(edge.to) ?? 0) - (index.get(edge.from) ?? 0));
      const bend = 18 + 14 * span;
      let d: string;
      let label: { x: number; y: number };
      if (axis === "column") {
        const cx = (a.l + a.r) / 2;
        if (!edge.back && span === 1) {
          d = `M${cx},${a.b} L${(b.l + b.r) / 2},${b.t - 2}`;
          label = { x: cx + 6, y: (a.b + b.t) / 2 };
        } else {
          const left = edge.back || arcsLeft;
          const out = edge.back ? bend : bend + 26;
          const side = left ? Math.min(a.l, b.l) - out : Math.max(a.r, b.r) + bend;
          const ax = left ? a.l : a.r;
          const bx = left ? b.l : b.r;
          const ay = (a.t + a.b) / 2;
          const by = (b.t + b.b) / 2;
          d = `M${ax},${ay} C${side},${ay} ${side},${by} ${bx + (left ? -2 : 2)},${by}`;
          label = { x: side, y: (ay + by) / 2 };
        }
      } else {
        const cy = (a.t + a.b) / 2;
        if (!edge.back && span === 1) {
          d = `M${a.r},${cy} L${b.l - 2},${(b.t + b.b) / 2}`;
          label = { x: (a.r + b.l) / 2, y: cy - 6 };
        } else {
          const side = edge.back ? Math.max(a.b, b.b) + bend : Math.min(a.t, b.t) - bend;
          const ay = edge.back ? a.b : a.t;
          const by = edge.back ? b.b : b.t;
          const ax = (a.l + a.r) / 2;
          const bx = (b.l + b.r) / 2;
          d = `M${ax},${ay} C${ax},${side} ${bx},${side} ${bx},${by + (edge.back ? 2 : -2)}`;
          label = { x: (ax + bx) / 2, y: side + (edge.back ? -4 : 4) };
        }
      }
      out.push({ key: `${k}`, d, label: edge.name ? label : null, edge });
    });
    setDrawn(out);
    setSize({ w: root.scrollWidth, h: root.scrollHeight });
  }, [box, edges, nodes, axis, arcsLeft]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure whenever cards move
  useLayoutEffect(measure, [measure, tick]);
  useEffect(() => {
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [box, measure]);
  return { drawn, size };
}

function EdgeLayer({
  drawn,
  size,
  activeFrom,
  labels = true,
  vertical = false,
}: {
  vertical?: boolean;
  drawn: Drawn[];
  size: { w: number; h: number };
  activeFrom: Place | null;
  labels?: boolean;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 overflow-visible text-muted-foreground"
      width={size.w}
      height={size.h}
    >
      <defs>
        <marker
          id="kf-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
        </marker>
      </defs>
      {drawn.map((p) => {
        const active = activeFrom !== null && p.edge.from === activeFrom;
        return (
          <g
            key={p.key}
            className={cn(
              active ? "text-primary" : "",
              activeFrom && !active && "opacity-30",
            )}
          >
            <path
              d={p.d}
              fill="none"
              stroke="currentColor"
              strokeWidth={active ? 2.5 : 1.5}
              strokeDasharray={p.edge.back ? "5 4" : undefined}
              markerEnd="url(#kf-arrow)"
            />
            {labels && p.label ? (
              <text
                x={p.label.x}
                y={p.label.y}
                textAnchor="middle"
                dominantBaseline="middle"
                transform={vertical ? `rotate(-90 ${p.label.x} ${p.label.y})` : undefined}
                className="fill-current text-[10px]"
                style={{
                  paintOrder: "stroke",
                  stroke: "var(--background)",
                  strokeWidth: 4,
                }}
              >
                {p.edge.back ? "↩ " : ""}
                {p.edge.name}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Variant A: Flow graph — Stage boxes holding cards, arrows between ---------- */

function VariantA({
  moves,
  drag,
  axis,
}: {
  moves: Moves;
  drag: Drag;
  axis: "row" | "column";
}) {
  const box = useRef<HTMLDivElement>(null);
  const { drawn, size } = useEdgePaths(
    box,
    moves.edges,
    moves.nodes,
    axis,
    moves.log.length,
  );
  return (
    <div
      ref={box}
      className={cn(
        "relative flex",
        axis === "row" ? "items-start gap-6 px-2 py-20" : "flex-col gap-8 px-10 py-2",
      )}
    >
      <EdgeLayer
        drawn={drawn}
        size={size}
        activeFrom={drag.drag?.from ?? null}
        vertical={axis === "column"}
      />
      {moves.nodes.map((node) => {
        const ideas = moves.ideas.filter((i) => moves.where(i) === node.id);
        return (
          <section
            key={node.id}
            aria-label={node.name}
            data-node={node.id}
            data-drop={node.id}
            className={cn(
              "relative z-10 grid content-start gap-2 rounded-xl border bg-muted/40 p-2 transition-all",
              axis === "row" ? "min-w-0 flex-1" : "w-full",
              node.id === DONE && "bg-transparent border-dashed",
              targetLook(drag.drag, moves, node.id),
            )}
          >
            <h2 className="flex items-center gap-2 px-1 font-medium text-sm">
              {node.id === DONE ? <Check className="size-4" /> : null}
              {node.name}
              <Badge variant="secondary">{ideas.length}</Badge>
            </h2>
            {ideas.map((idea) => (
              <DragCard key={idea.id} idea={idea} place={node.id} drag={drag} />
            ))}
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Variant B: Metro line — small stops on a line, Ideas as chips beside them ---------- */

function VariantB({
  moves,
  drag,
  axis,
}: {
  moves: Moves;
  drag: Drag;
  axis: "row" | "column";
}) {
  const box = useRef<HTMLDivElement>(null);
  const { drawn, size } = useEdgePaths(
    box,
    moves.edges,
    moves.nodes,
    axis,
    moves.log.length,
    true,
  );
  return (
    <div
      ref={box}
      className={cn(
        "relative flex",
        axis === "row"
          ? "items-start gap-6 px-2 pt-24 pb-24"
          : "flex-col gap-5 py-2 pr-2 pl-24",
      )}
    >
      <EdgeLayer
        drawn={drawn}
        size={size}
        activeFrom={drag.drag?.from ?? null}
        labels={axis === "row"}
      />
      {moves.nodes.map((node) => {
        const ideas = moves.ideas.filter((i) => moves.where(i) === node.id);
        return (
          <div
            key={node.id}
            data-drop={node.id}
            className={cn(
              "relative z-10 flex gap-2 rounded-full transition-all",
              axis === "row" ? "min-w-0 flex-1 flex-col items-center" : "items-start",
            )}
          >
            <section
              aria-label={node.name}
              data-node={node.id}
              className={cn(
                "flex w-28 shrink-0 items-center justify-between gap-1.5 rounded-full border-2 bg-background px-3 py-1 font-medium text-xs transition-all",
                node.id === DONE && "border-dashed",
                targetLook(drag.drag, moves, node.id),
              )}
            >
              {node.name}
              <span className="text-muted-foreground">{ideas.length}</span>
            </section>
            <div
              className={cn("grid gap-1", axis === "row" ? "w-full" : "min-w-0 flex-1")}
            >
              {ideas.map((idea) => (
                <DragCard key={idea.id} idea={idea} place={node.id} drag={drag} compact />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Variant C: Focus — one Stage at a time, its Routes as big drop targets ---------- */

function VariantC({ moves, drag }: { moves: Moves; drag: Drag }) {
  const firstBusy =
    moves.nodes.find(
      (n) => n.id !== DONE && moves.ideas.some((i) => moves.where(i) === n.id),
    )?.id ?? IDEA_QUEUE;
  const [focus, setFocus] = useState<Place>(firstBusy);
  const ideas = moves.ideas.filter((i) => moves.where(i) === focus);
  const routes = moves.edges.filter((e) => e.from === focus);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
        {moves.nodes.map((node) => {
          const count = moves.ideas.filter((i) => moves.where(i) === node.id).length;
          return (
            <Button
              key={node.id}
              size="sm"
              variant={focus === node.id ? "secondary" : "ghost"}
              aria-pressed={focus === node.id}
              data-drop={node.id}
              onClick={() => setFocus(node.id)}
              className={cn(
                "gap-1 transition-all",
                focus === node.id && "bg-background shadow-xs",
                targetLook(drag.drag, moves, node.id),
              )}
            >
              {node.name}
              {count ? (
                <span className="text-muted-foreground text-xs">{count}</span>
              ) : null}
            </Button>
          );
        })}
      </div>
      <section
        aria-label={moves.nameOf(focus)}
        className="grid gap-2 rounded-xl bg-muted/40 p-3"
      >
        <h2 className="font-medium">{moves.nameOf(focus)}</h2>
        {ideas.length === 0 ? (
          <div className="text-muted-foreground text-sm">No Ideas here</div>
        ) : (
          ideas.map((idea) => (
            <DragCard key={idea.id} idea={idea} place={focus} drag={drag} />
          ))
        )}
      </section>
      {routes.length ? (
        <div className="grid gap-2">
          <div className="text-muted-foreground text-xs">
            Drop on a Route, or on any Stage above
          </div>
          <div className="grid grid-cols-2 gap-2">
            {routes.map((route) => (
              <RouteTarget
                key={`${route.to}-${route.name}`}
                route={route}
                moves={moves}
                drag={drag}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RouteTarget({ route, moves, drag }: { route: Edge; moves: Moves; drag: Drag }) {
  const over = drag.drag?.over === route.to;
  return (
    <div
      data-drop={route.to}
      className={cn(
        "grid min-h-16 content-center gap-0.5 rounded-xl border-2 border-dashed p-3 transition-all",
        drag.drag && "border-primary/60",
        over && "border-solid border-primary bg-primary/10",
      )}
    >
      <div className="flex items-center gap-1 font-medium text-sm">
        {route.back ? <CornerUpLeft className="size-4" /> : null}
        {route.to === DONE ? <Check className="size-4" /> : null}
        {moves.nameOf(route.to)}
      </div>
      {route.name ? (
        <div className="text-muted-foreground text-xs">{route.name}</div>
      ) : null}
    </div>
  );
}

/**
 * The prototype in place of the Pipeline: `place` says where it sits, which picks the graph's
 * direction (a wide Workspace page runs left to right; a phone and the panel run top to bottom).
 */
export function DrawnGraphPrototype({
  state,
  workspace,
  variant,
  place,
}: {
  state: AppState;
  workspace: Workspace;
  variant: string;
  place: "page" | "panel";
}): ReactNode {
  const moves = useLocalMoves(state, workspace);
  const drag = useDrag(moves);
  const wide = useIsWide();
  const axis = place === "page" && wide ? "row" : "column";
  return (
    <div className="grid gap-3 pb-16">
      {variant === "B" ? (
        <VariantB moves={moves} drag={drag} axis={axis} />
      ) : variant === "C" ? (
        <VariantC moves={moves} drag={drag} />
      ) : (
        <VariantA moves={moves} drag={drag} axis={axis} />
      )}
      <MoveLog moves={moves} />
      <DragGhost drag={drag.drag} moves={moves} />
      {place === "page" ? (
        <PrototypeSwitcher variants={VARIANTS} current={variant} />
      ) : null}
    </div>
  );
}
