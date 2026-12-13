/**
 * The board as Metro lines (#95), one per Flow: a line's stops are its Flow's Stages in order,
 * then Done, and the tracks between them. The main line joins neighbouring stops in order, named
 * by a Route between them where there is one; a Route past its neighbour is a skip, and one to
 * an earlier Stage a back line. A Route to a Stage off the line is a transfer to another Flow:
 * the Idea's sheet offers it, and it isn't drawn.
 */
import type { Flow, Idea, Move, Session, Stage } from "../../src/shared/api.ts";
import type { FlowColor } from "../../src/shared/pipeline.ts";
import { needsYouByFlow } from "./attention.ts";
import { DONE } from "./place.ts";

/** A stop on the line: the Idea queue, a Stage or Done, by its picker value. */
export interface MetroStop {
  id: string;
  name: string;
}

export type LineKind = "main" | "skip" | "back";

/** A track between two stops: the main line, a skip or a back Route. */
export interface Track {
  from: string;
  to: string;
  name: string;
  kind: LineKind;
}

/** The stops and tracks of one line, from its Stages in order. */
export function metroGraph(stages: Stage[]): { stops: MetroStop[]; tracks: Track[] } {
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
  const main = stops.slice(1).map((stop, index): Track => {
    const from = stops[index]?.id ?? DONE;
    const named = routes.find((route) => route.from === from && route.to === stop.id);
    return { from, to: stop.id, name: named?.name ?? "", kind: "main" };
  });
  const others = routes.flatMap((route): Track[] => {
    const span = (position.get(route.to) ?? 0) - (position.get(route.from) ?? 0);
    if (span === 1) return [];
    return [{ ...route, kind: span > 1 ? "skip" : "back" }];
  });
  return { stops, tracks: [...main, ...others] };
}

/**
 * Which level each skip and back track arcs at, so that no two arcs on one level overlap along
 * the line: the shortest arcs take the lowest levels, nearest the stops. Arcs that only meet at
 * a stop may share a level. The main line has none.
 */
export function arcLevels({
  stops,
  tracks,
}: {
  stops: MetroStop[];
  tracks: Track[];
}): Map<Track, number> {
  const position = new Map(stops.map((stop, index) => [stop.id, index]));
  const spanOf = (track: Track) => {
    const a = position.get(track.from) ?? 0;
    const b = position.get(track.to) ?? 0;
    return { start: Math.min(a, b), end: Math.max(a, b) };
  };
  const arcs = tracks
    .filter((track) => track.kind !== "main")
    .map((track) => ({ track, ...spanOf(track) }))
    .sort((x, y) => x.end - x.start - (y.end - y.start));
  const placed: { start: number; end: number }[][] = [];
  const levels = new Map<Track, number>();
  for (const arc of arcs) {
    let level = 0;
    while (placed[level]?.some((other) => arc.start < other.end && other.start < arc.end))
      level++;
    placed[level] = [...(placed[level] ?? []), arc];
    levels.set(arc.track, level);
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

/** The key of the line of Stages on no Flow, which has no id. */
export const NO_FLOW_LINE = "__none";

/** What names a line among the board's lines: its Flow's id, or NO_FLOW_LINE. */
export const lineKey = (line: BoardLine): string => line.id ?? NO_FLOW_LINE;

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
 * Which line a phone's board opens on: the first line with a Session Waiting, else one with a
 * Bell, in the board's order (ticket 452); else the line of the Idea that moved last, of those
 * on a line; else the first line. `moves` are oldest first.
 */
export function lineToOpen(
  ideas: Idea[],
  moves: Move[],
  lineIds: (string | null)[],
  sessions: readonly Session[] = [],
): string | null {
  const needs = needsYouByFlow(sessions, ideas);
  for (const kind of ["waiting", "bell"] as const) {
    const first = lineIds.find((id) => (needs.get(id)?.[kind] ?? 0) > 0);
    if (first !== undefined) return first;
  }
  const flowOf = new Map(ideas.map((idea) => [idea.id, idea.flowId]));
  for (const move of [...moves].reverse()) {
    const flowId = flowOf.get(move.ideaId);
    if (flowId !== undefined && flowId !== null && lineIds.includes(flowId))
      return flowId;
  }
  return lineIds[0] ?? null;
}

/**
 * The Ideas at a stop on a line: those on its Flow at that Stage, or Done on it, newest first.
 * The Idea queue is no line's.
 */
export function ideasAt(ideas: Idea[], line: BoardLine, stop: string): Idea[] {
  const here = ideas.filter((idea) => idea.flowId === line.id);
  if (stop === DONE)
    return here
      .filter((idea) => idea.doneAt !== null)
      .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  return here.filter((idea) => idea.stageId === stop && idea.doneAt === null);
}
