/**
 * The board as Metro lines (#95), one per Flow: a line's stops are its Flow's Stages in order,
 * then Done, and the lines between them. The main line joins neighbouring stops in order, named
 * by a Route between them where there is one; a Route past its neighbour is a skip, and one to
 * an earlier Stage a back line. A Route to a Stage off the line is a transfer to another Flow:
 * the Idea's sheet offers it, and it isn't drawn.
 */
import type { Flow, Idea, Move, Stage } from "../../src/shared/api.ts";
import type { FlowColor } from "../../src/shared/pipeline.ts";
import { DONE } from "./place.ts";

/** A stop on the line: the Idea queue, a Stage or Done, by its picker value. */
export interface MetroStop {
  id: string;
  name: string;
}

export type LineKind = "main" | "skip" | "back";

export interface MetroLine {
  from: string;
  to: string;
  name: string;
  kind: LineKind;
}

/** The stops and lines of one line, from its Stages in order. */
export function metroGraph(stages: Stage[]): { stops: MetroStop[]; lines: MetroLine[] } {
  const stops: MetroStop[] = [
    ...stages.map((stage) => ({ id: stage.id, name: stage.name })),
    { id: DONE, name: "Done" },
  ];
  const position = new Map(stops.map((stop, index) => [stop.id, index]));
  const routes = stages.flatMap((stage) =>
    stage.routes
      .map((route) => ({ from: stage.id, to: route.toStageId ?? DONE, name: route.name }))
      .filter((route) => position.has(route.to)),
  );
  const main = stops.slice(1).map((stop, index): MetroLine => {
    const from = stops[index]?.id ?? DONE;
    const named = routes.find((route) => route.from === from && route.to === stop.id);
    return { from, to: stop.id, name: named?.name ?? "", kind: "main" };
  });
  const others = routes.flatMap((route): MetroLine[] => {
    const span = (position.get(route.to) ?? 0) - (position.get(route.from) ?? 0);
    if (span === 1) return [];
    return [{ ...route, kind: span > 1 ? "skip" : "back" }];
  });
  return { stops, lines: [...main, ...others] };
}

/**
 * Which level each skip and back line arcs at, so that no two arcs on one level overlap along
 * the line: the shortest arcs take the lowest levels, nearest the stops. Arcs that only meet at
 * a stop may share a level. The main line has none.
 */
export function arcLevels({
  stops,
  lines,
}: {
  stops: MetroStop[];
  lines: MetroLine[];
}): Map<MetroLine, number> {
  const position = new Map(stops.map((stop, index) => [stop.id, index]));
  const spanOf = (line: MetroLine) => {
    const a = position.get(line.from) ?? 0;
    const b = position.get(line.to) ?? 0;
    return { start: Math.min(a, b), end: Math.max(a, b) };
  };
  const arcs = lines
    .filter((line) => line.kind !== "main")
    .map((line) => ({ line, ...spanOf(line) }))
    .sort((x, y) => x.end - x.start - (y.end - y.start));
  const placed: { start: number; end: number }[][] = [];
  const levels = new Map<MetroLine, number>();
  for (const arc of arcs) {
    let level = 0;
    while (placed[level]?.some((other) => arc.start < other.end && other.start < arc.end))
      level++;
    placed[level] = [...(placed[level] ?? []), arc];
    levels.set(arc.line, level);
  }
  return levels;
}

/** One line on the board: a Flow, or the Stages on no Flow (`id` null). */
export interface BoardLine {
  id: string | null;
  name: string;
  color: FlowColor | null;
  stages: Stage[];
}

/**
 * The board's lines: one per Flow, in order, then one for the Stages that no Flow holds (one
 * added in Settings), when there are such Stages or `ideasOffFlows` (an Idea at a Stage or Done
 * on no Flow).
 */
export function boardLines(
  stages: Stage[],
  flows: Flow[],
  ideasOffFlows = false,
): BoardLine[] {
  const byId = new Map(stages.map((stage) => [stage.id, stage]));
  const lines: BoardLine[] = flows.map((flow) => ({
    id: flow.id,
    name: flow.name,
    color: flow.color,
    stages: flow.stageIds.flatMap((id) => byId.get(id) ?? []),
  }));
  const onFlows = new Set(flows.flatMap((flow) => flow.stageIds));
  const rest = stages.filter((stage) => !onFlows.has(stage.id));
  return rest.length > 0 || ideasOffFlows
    ? [...lines, { id: null, name: "No Flow", color: null, stages: rest }]
    : lines;
}

/**
 * Which line a phone's board opens on: the line of the Idea that moved last, of those on a
 * line; else the first line. `moves` are oldest first.
 */
export function lineToOpen(
  ideas: Idea[],
  moves: Move[],
  lineIds: (string | null)[],
): string | null {
  const flowOf = new Map(ideas.map((idea) => [idea.id, idea.flowId]));
  for (const move of [...moves].reverse()) {
    const flowId = flowOf.get(move.ideaId);
    if (flowId !== undefined && flowId !== null && lineIds.includes(flowId))
      return flowId;
  }
  return lineIds[0] ?? null;
}
