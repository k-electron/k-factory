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
