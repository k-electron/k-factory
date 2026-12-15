/**
 * The ids in `order` with the one at `index` swapped with its neighbour `by` places away, or
 * undefined when there is no such neighbour.
 */
export function swapped(
  order: string[],
  index: number,
  by: -1 | 1,
): string[] | undefined {
  const next = [...order];
  const [a, b] = [next[index], next[index + by]];
  if (a === undefined || b === undefined) return undefined;
  next[index] = b;
  next[index + by] = a;
  return next;
}

/**
 * The ids in `order` with the one at `from` taken out and put in at `to`, or undefined when it
 * stays where it is or either place is outside the list.
 */
export function movedTo(order: string[], from: number, to: number): string[] | undefined {
  const inList = (at: number) => Number.isInteger(at) && at >= 0 && at < order.length;
  if (from === to || !inList(from) || !inList(to)) return undefined;
  const next = [...order];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as string);
  return next;
}

/** One place a thing in a list can be put (ticket 264). */
export interface Place {
  /** Where it would sit in the list. */
  index: number;
  /** "First", "Last", or "After" the one it would follow. */
  label: string;
  /** The name of the one it would follow; none for First. */
  after: string | undefined;
}

/**
 * Every place the one at `index` among `names` can be put, counted with it already out of the
 * list, so each place is named by a neighbour that stays put: First, After each, then Last.
 */
export function placesFor(names: readonly string[], index: number): Place[] {
  const others = names.filter((_, at) => at !== index);
  return names.map((_, at) => {
    const after = others[at - 1];
    const label =
      at === 0 ? "First" : at === names.length - 1 ? "Last" : `After ${after}`;
    return { index: at, label, after };
  });
}
