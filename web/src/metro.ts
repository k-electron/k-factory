/**
 * The board as a Metro line (#95): its stops, from the Idea queue through every Stage to Done,
 * and the lines between them. The main line joins neighbouring stops in order, named by a
 * Route between them where there is one; a Route past its neighbour is a skip, and one to an
 * earlier Stage a back line.
 */
import type { Stage } from "../../src/shared/api.ts";
import { DONE, IDEA_QUEUE } from "./place.ts";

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

export function metroGraph(stages: Stage[]): { stops: MetroStop[]; lines: MetroLine[] } {
  const stops: MetroStop[] = [
    { id: IDEA_QUEUE, name: "Idea queue" },
    ...stages.map((stage) => ({ id: stage.id, name: stage.name })),
    { id: DONE, name: "Done" },
  ];
  const position = new Map(stops.map((stop, index) => [stop.id, index]));
  const routes = stages.flatMap((stage) =>
    stage.routes.map((route) => ({
      from: stage.id,
      to: route.toStageId ?? DONE,
      name: route.name,
    })),
  );
  const main = stops.slice(1).map((stop, index): MetroLine => {
    const from = stops[index]?.id ?? IDEA_QUEUE;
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
