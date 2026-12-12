import { type CSSProperties, useId } from "react";
import { cn } from "@/lib/utils";
import { stagger, useFirstDraw } from "../decoration";

/**
 * The pictures of the empty states that open a place (ticket 248, design language 2, 3.3 and
 * 3.12): hand-built SVG for shadcn's EmptyMedia. Each is a picture only (`aria-hidden`), saying
 * nothing its Empty's words don't. Lines that carry a shape are `muted-foreground` (3:1 or more
 * over what lies behind them in both Appearances), surfaces `background` or `card`, and Decor
 * shows only as a wash at the wash alpha. No Flow colour: neither picture means a Flow.
 *
 * Each draws in once, when it is first drawn: its pieces rise a step apart and its line draws
 * from its start, at `reveal`; under reduced motion they fade in together at `close` (index.css).
 * The entrance classes go once it has run, so nothing in it moves again.
 */

/** A piece of the picture that draws in at its step: `decor-rise`, or a line's `decor-grow-x`. */
function usePiece() {
  const drawing = useFirstDraw();
  return (step: number, entrance: "decor-rise" | "decor-grow-x" = "decor-rise") => ({
    "data-slot": "empty-picture-part",
    // An SVG piece moves about its own box: a line grows from its own start.
    className: cn(drawing && entrance, "[transform-box:fill-box]"),
    style: stagger(step),
  });
}

/** A Decor hue's stop in a gradient, never stronger than the wash alpha (design language 1.1). */
const decorStop = (hue: "blue" | "cyan" | "pink", share = 1): CSSProperties => ({
  stopColor: `var(--decor-${hue})`,
  stopOpacity: `calc(var(--decor-wash-alpha) * ${share})`,
});

const LINE = { stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" } as const;
const RING = { stroke: "currentColor", strokeWidth: 1.5, r: 5 } as const;

/** A Stop on a pictured line: a ring on the page's own surface, so the line stops at its edge. */
function Ring({ x, y }: { x: number; y: number }) {
  return <circle data-shape="stop" cx={x} cy={y} {...RING} className="fill-background" />;
}

/** Done, at a pictured line's end: a ring with its dot. */
function DoneRing({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Ring x={x} y={y} />
      <circle data-shape="done" cx={x} cy={y} r={2} fill="currentColor" />
    </>
  );
}

const SVG = "h-auto max-w-full text-muted-foreground";

/**
 * Home's first run: a project folder becoming a Metro line. The line starts inside the folder
 * and runs out of it through three Stops to Done. Home's own wash lies behind it, so the picture
 * adds none of its own: only the folder's face carries a Decor wash, over its own card.
 */
export function FirstRunPicture() {
  const piece = usePiece();
  const face = useId();
  return (
    <svg
      aria-hidden
      data-slot="empty-picture"
      viewBox="0 0 200 96"
      width={200}
      height={96}
      className={SVG}
    >
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={decorStop("blue")} />
          <stop offset="1" style={decorStop("cyan")} />
        </linearGradient>
      </defs>
      <g {...piece(0)}>
        <path
          d="M10 30a4 4 0 0 1 4-4h18l6 6h30a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z"
          className="fill-card"
        />
        <path
          d="M10 30a4 4 0 0 1 4-4h18l6 6h30a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z"
          fill={`url(#${face})`}
        />
        <path
          data-shape="folder"
          d="M10 30a4 4 0 0 1 4-4h18l6 6h30a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <circle data-shape="start" cx={41} cy={56} r={3} fill="currentColor" />
      </g>
      <path data-shape="line" d="M41 56H190" {...LINE} {...piece(1, "decor-grow-x")} />
      <g {...piece(2)}>
        <Ring x={100} y={56} />
      </g>
      <g {...piece(3)}>
        <Ring x={130} y={56} />
      </g>
      <g {...piece(4)}>
        <Ring x={160} y={56} />
      </g>
      <g {...piece(5)}>
        <DoneRing x={190} y={56} />
      </g>
    </svg>
  );
}

/**
 * A new Workspace's empty Pipeline: an empty line waiting for its first chip, which hovers over
 * the first Stop as a dashed outline with a plus, over a soft Decor wash.
 */
export function NoIdeasPicture() {
  const piece = usePiece();
  const wash = useId();
  return (
    <svg
      aria-hidden
      data-slot="empty-picture"
      viewBox="0 0 200 88"
      width={200}
      height={88}
      className={SVG}
    >
      <defs>
        <radialGradient id={wash} cx="0.5" cy="0.5" r="0.5" fx="0.3" fy="0.4">
          <stop offset="0" style={decorStop("blue")} />
          <stop offset="0.55" style={decorStop("cyan", 0.6)} />
          <stop offset="1" style={decorStop("pink", 0)} />
        </radialGradient>
      </defs>
      <ellipse cx={100} cy={44} rx={100} ry={44} fill={`url(#${wash})`} {...piece(0)} />
      <path data-shape="line" d="M16 64H184" {...LINE} {...piece(1, "decor-grow-x")} />
      <g {...piece(2)}>
        <Ring x={40} y={64} />
      </g>
      <g {...piece(3)}>
        <Ring x={88} y={64} />
      </g>
      <g {...piece(4)}>
        <Ring x={136} y={64} />
        <DoneRing x={184} y={64} />
      </g>
      <g {...piece(5)}>
        <rect
          data-shape="chip"
          x={12}
          y={14}
          width={56}
          height={22}
          rx={11}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <path
          data-shape="plus"
          d="M40 20v10M35 25h10"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        <path
          data-shape="drop"
          d="M40 41v12"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeDasharray="2 3"
        />
      </g>
    </svg>
  );
}
