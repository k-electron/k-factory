/**
 * Which Flows have a tab on a phone's board (ticket 499): the Flows with work and the one
 * shown, in the board's order, as many as fit the width; every other Flow goes under More.
 */
import type { NeedsYou } from "./attention.ts";

/** One line of the board, as its tab row needs it. */
export interface FlowTabLine {
  /** The line's key (`lineKey`). */
  key: string;
  /** Its Ideas that aren't Done. */
  active: number;
  /** What its Sessions need from the Owner, if anything. */
  needs?: NeedsYou;
}

/** A Flow has work while an Idea on it isn't Done, or a Session on it needs the Owner. */
export function hasWork({ active, needs }: FlowTabLine): boolean {
  return active > 0 || (needs?.waiting ?? 0) > 0 || (needs?.bell ?? 0) > 0;
}

/**
 * The tabs and More's rows, each in the board's order, and what needs the Owner under More, which
 * More says in words so it is never hidden in a closed menu (ticket 535). `widths` holds each
 * tab's drawn width; a tab not drawn yet counts as fitting, so it is drawn and measured. Short of
 * room, the shown Flow keeps its tab first, then each with a Session Waiting, then with a Bell,
 * then the busiest, ties by the board's order (principle 17: what needs the Owner is never under
 * More while a busier Flow has a tab). The order of the tabs never changes with need or count, so
 * nothing slides under the Owner's thumb (principle 12).
 */
export function flowTabs({
  lines,
  shown,
  widths,
  room,
  moreWidth,
}: {
  lines: readonly FlowTabLine[];
  shown: string;
  widths: ReadonlyMap<string, number>;
  room: number;
  moreWidth: number;
}): { tabs: string[]; more: string[]; moreNeeds: NeedsYou } {
  const candidates = lines.filter((line) => line.key === shown || hasWork(line));
  const width = (line: FlowTabLine) => widths.get(line.key) ?? 0;
  const total = candidates.reduce((sum, line) => sum + width(line), 0);
  const others = lines.length - candidates.length;
  const fitsWhole = total <= (others === 0 ? room : room - moreWidth);
  const kept = new Set<string>();
  if (fitsWhole) for (const line of candidates) kept.add(line.key);
  else {
    let used = 0;
    for (const line of [...candidates].sort(byPriority(shown, lines))) {
      if (line.key !== shown && used + width(line) > room - moreWidth) break;
      kept.add(line.key);
      used += width(line);
    }
  }
  const under = lines.filter((line) => !kept.has(line.key));
  return {
    tabs: lines.filter((line) => kept.has(line.key)).map((line) => line.key),
    more: under.map((line) => line.key),
    moreNeeds: {
      waiting: under.reduce((sum, line) => sum + (line.needs?.waiting ?? 0), 0),
      bell: under.reduce((sum, line) => sum + (line.needs?.bell ?? 0), 0),
    },
  };
}

/** Shown first, then Waiting, then a Bell, then the most Ideas, then the board's order. */
function byPriority(shown: string, lines: readonly FlowTabLine[]) {
  const rank = (line: FlowTabLine) => [
    line.key === shown ? 0 : 1,
    (line.needs?.waiting ?? 0) > 0 ? 0 : 1,
    (line.needs?.bell ?? 0) > 0 ? 0 : 1,
    -line.active,
    lines.indexOf(line),
  ];
  return (a: FlowTabLine, b: FlowTabLine) => {
    const [ra, rb] = [rank(a), rank(b)];
    const at = ra.findIndex((value, index) => value !== rb[index]);
    return at === -1 ? 0 : (ra[at] ?? 0) - (rb[at] ?? 0);
  };
}
