import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { AppState } from "../api";
import { flowBorder, flowDot } from "../flowColor";
import { reducedMotion } from "../motion";
import {
  PICTURE_HEIGHT,
  type PictureDot,
  type PictureLine,
  pipelinePicture,
} from "../pipelinePicture";

/** A line or dot's fill: its Flow's colour, or muted for the Idea queue and the Stages on no Flow. */
const fill = (color: Parameters<typeof flowDot>[0]) =>
  color === null ? "bg-muted-foreground" : flowDot(color);

/** Where a line sits: its start along the width, its centre down the picture. */
const linePlace = (line: PictureLine, weight: number) =>
  `${line.x * 100}cqw ${line.y - weight / 2}px`;

/**
 * Where a dot of size `dot` sits: at its Stop, moved along by its place among the Stop's dots,
 * which draw closer together where many share a Stop.
 */
const dotPlace = (each: PictureDot, dot: number) =>
  `calc(${each.x * 100}cqw + ${each.spread} * min(${dot + 1}px, ${each.room * 100}cqw) - ${
    dot / 2
  }px) ${each.y - dot / 2}px`;

/**
 * A Workspace card's picture of its Pipeline (ticket 247, design language 2 and 3.12): a short
 * line per Flow that holds one of its Ideas, in the Flow's colour, and a dot for each Idea at its
 * Stop. A picture only (`aria-hidden`): the card's counts say it in words. Places are set by
 * `translate` in the picture's own width (container units), so a Move glides an Idea's dot to its
 * new Stop and a line coming in or going fades, and nothing around the picture moves. Under
 * reduced motion a dot or line that moves is drawn afresh where it lands and fades in there.
 */
export function PipelinePicture({
  state,
  workspaceId,
  seen,
  glideAfter = 0,
}: {
  state: AppState;
  workspaceId: string;
  /**
   * The state as the Device last saw this Workspace (ticket 350): the picture first draws each Idea
   * that Moved since where it stood, then glides it to where it is now, `glideAfter` ms on, once
   * the card has risen in. Under reduced motion the moved dot fades in where it is instead.
   * Read on the first draw only (design language 1.6, rule 11).
   */
  seen?: AppState;
  glideAfter?: number;
}) {
  const [from] = useState(() => (reducedMotion() ? undefined : seen));
  const [arrived, setArrived] = useState(from === undefined);
  useEffect(() => {
    if (arrived) return;
    // A frame paints the old places before the change, so it is a glide, not a jump.
    let frame = 0;
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(() => setArrived(true));
    }, glideAfter);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [arrived, glideAfter]);
  const { lines, dots, dot } = pipelinePicture(
    arrived ? state : (from ?? state),
    workspaceId,
  );
  // Under reduced motion, a dot whose Idea moved since the last look fades in where it is.
  const [movedSince] = useState(() =>
    seen && reducedMotion() ? movedIdeas(seen, state, workspaceId) : new Set<string>(),
  );
  const reduced = reducedMotion();
  const station = Math.max(2, dot - 2);
  // A line is 2 px, or a hairline where many lines draw close together, so its dots still show.
  const weight = dot >= 5 ? 2 : 1;
  const lineKey = (line: (typeof lines)[number]) =>
    reduced ? `${line.key}@${linePlace(line, weight)}` : line.key;
  const dotKey = (each: (typeof dots)[number]) =>
    reduced ? `${each.idea.id}@${dotPlace(each, dot)}` : each.idea.id;
  // What the card's first draw holds comes in with the card's own rise (ticket 240); what comes
  // in later, a new Idea or, under reduced motion, a dot drawn afresh where it landed, fades in.
  const first = useRef<Set<string>>(undefined);
  first.current ??= new Set([
    ...lines.map(lineKey),
    ...dots.filter((each) => !movedSince.has(each.idea.id)).map(dotKey),
  ]);
  const appear = (key: string) => (first.current?.has(key) ? undefined : "decor-appear");

  return (
    <div
      aria-hidden
      data-slot="pipeline-picture"
      className="pointer-events-none relative w-full [container-type:size]"
      style={{ height: PICTURE_HEIGHT }}
    >
      {lines.map((line) => {
        const key = lineKey(line);
        return (
          <span
            key={key}
            data-line={line.name}
            data-slot="pipeline-line"
            className={cn(
              "decor-glide absolute top-0 left-0 rounded-full",
              fill(line.color),
              appear(key),
            )}
            style={{
              width: `${line.length * 100}cqw`,
              height: weight,
              translate: linePlace(line, weight),
              opacity: line.shown ? 1 : 0,
            }}
          >
            {line.stops.map((at) => (
              <span
                key={at}
                className={cn(
                  "-translate-x-1/2 -translate-y-1/2 absolute top-1/2 rounded-full border bg-card",
                  line.color === null
                    ? "border-muted-foreground"
                    : flowBorder(line.color),
                )}
                style={{ left: `${at * 100}%`, width: station, height: station }}
              />
            ))}
          </span>
        );
      })}
      {dots.map((each) => {
        const key = dotKey(each);
        return (
          <span
            key={key}
            data-dot
            data-dot-line={each.line ?? undefined}
            data-dot-stop={each.stop}
            data-slot="pipeline-dot"
            className={cn(
              "decor-glide absolute top-0 left-0 rounded-full",
              fill(each.color),
              appear(key),
            )}
            style={{ width: dot, height: dot, translate: dotPlace(each, dot) }}
          />
        );
      })}
    </div>
  );
}

/** The Ideas of the Workspace whose dot stands somewhere else in `now` than in `seen`. */
function movedIdeas(seen: AppState, now: AppState, workspaceId: string): Set<string> {
  const placeOf = (state: AppState) =>
    new Map(
      pipelinePicture(state, workspaceId).dots.map((each) => [
        each.idea.id,
        `${each.line}/${each.stop}`,
      ]),
    );
  const before = placeOf(seen);
  return new Set(
    [...placeOf(now)].filter(([id, place]) => before.get(id) !== place).map(([id]) => id),
  );
}
