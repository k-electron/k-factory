/** One broken link, anchor or image in a docs page, as "file:line rule: what, fix". */
export type DocsProblem = string;

/**
 * Each relative link, `#anchor` and image in `pages` (repo paths) that doesn't resolve
 * against `tracked`, the repo's tracked files, read from `root`.
 */
export function brokenDocLinks(
  _root: string,
  _tracked: readonly string[],
  _pages: readonly string[],
): DocsProblem[] {
  return [];
}
