/**
 * The picture of a Workspace's Pipeline on its Home card (ticket 247, design language 2 and
 * 3.12): one short line per Flow that holds one of its Ideas, a dot for each Idea at its Stop,
 * the Idea queue at the start and Done at the end of each line. Worked out from the state Home
 * already has; the card's words say the same, so this is a picture only.
 */
import type { AppState, Idea } from "../../src/shared/api.ts";
import type { FlowColor } from "../../src/shared/pipeline.ts";
import { boardLines, ideasAt, lineKey } from "./metro.ts";
import { DONE, isQueued } from "./place.ts";

/** The picture's height in px: room for three lines at full spacing (`h-8`). */
export const PICTURE_HEIGHT = 32;
/** The most space between two lines, in px; more lines than three draw closer together. */
const LINE_PITCH = 10;
/** An Idea's dot at full size, in px; it shrinks when lines draw closer than it. */
const DOT = 6;
/** Where the Idea queue's dots gather, and how wide, as shares of the picture's width. */
const QUEUE_AT = 0.06;
const QUEUE_WIDTH = 0.12;
/** Where every line starts, as a share of the picture's width. */
const LINES_FROM = 0.16;

/** A dot, placed by its centre: `x` a share of the width, `spread` its place among its Stop's. */
export interface PictureDot {
  idea: Idea;
  /** The line's name, or null for the Idea queue. */
  line: string | null;
  /** The Stop's name: a Stage's, Done or the Idea queue. */
  stop: string;
  color: FlowColor | null;
  x: number;
  y: number;
  /** How far from the Stop's centre, in dot spacings: 0 alone, -0.5 and 0.5 for two. */
  spread: number;
  /** The most space between two dots at its Stop, as a share of the width, so they fit. */
  room: number;
}

export interface PictureLine {
  key: string;
  name: string;
  color: FlowColor | null;
  /** Whether it holds one of the Workspace's Ideas, so shows; otherwise it rests unseen. */
  shown: boolean;
  /** Its start and length, as shares of the width; `y` its centre in px. */
  x: number;
  length: number;
  y: number;
  /** Its Stops' places along it, as shares of its length. */
  stops: number[];
}

export interface Picture {
  lines: PictureLine[];
  dots: PictureDot[];
  /** The size of every dot, in px, for how close the lines are. */
  dot: number;
}

/** Where line `index` of `count` sits, by its centre in px. */
function rowY(index: number, count: number): number {
  const pitch = Math.min(LINE_PITCH, (PICTURE_HEIGHT - 2) / Math.max(1, count));
  return PICTURE_HEIGHT / 2 + (index - (count - 1) / 2) * pitch;
}

/** The picture of Workspace `workspaceId`'s Pipeline, from the state as Home has it. */
export function pipelinePicture(state: AppState, workspaceId: string): Picture {
  const ideas = state.ideas.filter((idea) => idea.workspaceId === workspaceId);
  // Every line the board could show, the one for Stages on no Flow among them, so a line that
  // gains its first Idea fades in where it was waiting rather than being built then.
  const lines = boardLines(state.stages, state.flows, true).map((line) => {
    const stops = [...line.stages.map((stage) => stage.id), DONE];
    return {
      line,
      stops: stops.map((stop) => ({
        name:
          stop === DONE ? "Done" : (line.stages.find((s) => s.id === stop)?.name ?? ""),
        ideas: ideasAt(ideas, line, stop),
      })),
    };
  });
  const longest = Math.max(2, ...lines.map(({ stops }) => stops.length));
  const step = (1 - LINES_FROM) / (longest - 1);
  const shown = lines.filter(({ stops }) => stops.some((stop) => stop.ideas.length > 0));
  const count = shown.length;
  const pitch = Math.min(LINE_PITCH, (PICTURE_HEIGHT - 2) / Math.max(1, count));
  const dot = Math.max(3, Math.min(DOT, Math.floor(pitch) - 1));

  const pictureLines: PictureLine[] = [];
  const dots: PictureDot[] = [];
  for (const entry of lines) {
    const isShown = shown.includes(entry);
    // A line at rest sits where it would show, so showing it moves no other line twice.
    const among = isShown
      ? shown
      : lines.filter((each) => each === entry || shown.includes(each));
    const y = rowY(among.indexOf(entry), isShown ? count : count + 1);
    const length = (entry.stops.length - 1) * step;
    pictureLines.push({
      key: lineKey(entry.line),
      name: entry.line.name,
      color: entry.line.color,
      shown: isShown,
      x: LINES_FROM,
      length,
      y,
      stops: entry.stops.map((_, index) =>
        entry.stops.length > 1 ? index / (entry.stops.length - 1) : 1,
      ),
    });
    entry.stops.forEach((stop, index) => {
      stop.ideas.forEach((idea, k) => {
        dots.push({
          idea,
          line: entry.line.name,
          stop: stop.name,
          color: entry.line.color,
          x: LINES_FROM + index * step,
          y,
          spread: k - (stop.ideas.length - 1) / 2,
          room: (step * 0.7) / stop.ideas.length,
        });
      });
    });
  }
  const queued = ideas.filter(isQueued);
  queued.forEach((idea, k) => {
    dots.push({
      idea,
      line: null,
      stop: "Idea queue",
      color: null,
      x: QUEUE_AT,
      y: PICTURE_HEIGHT / 2,
      spread: k - (queued.length - 1) / 2,
      room: QUEUE_WIDTH / queued.length,
    });
  });
  // The same order every time, so React keeps each Idea's dot and glides it.
  dots.sort((a, b) => a.idea.id.localeCompare(b.idea.id));
  return { lines: pictureLines, dots, dot };
}
