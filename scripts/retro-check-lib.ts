// What `node scripts/retro-check.ts` decides (ticket 387): the Owner asked for a retro after
// each merge, so a pull request that closes a ticket must add, or already have, a retro in
// `docs/retros/` named for one of the tickets it closes. Pure, so it is tested without GitHub.

/** GitHub's closing words before an issue number, colon optional: close, fixes, resolved…. */
const CLOSING = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s*#(\d+)\b/gi;

/** The tickets a pull request's body closes, in order, each once. */
export function closedTickets(body: string): number[] {
  const tickets = new Set<number>();
  for (const match of body.matchAll(CLOSING)) tickets.add(Number(match[1]));
  return [...tickets].sort((a, b) => a - b);
}

/** A retro's file name starts with its ticket's number, padded to three digits: `007-…`. */
const retroPrefix = (ticket: number) => `${String(ticket).padStart(3, "0")}-`;

/**
 * Why the pull request with `body` lacks its retro, given the file names in `docs/retros/`, or
 * null when it closes nothing or has a retro for one of the tickets it closes (one retro per
 * merge, so a PR that closes a spec's tickets together writes one).
 */
export function retroProblem(body: string, retroFiles: string[]): string | null {
  const tickets = closedTickets(body);
  if (tickets.length === 0) return null;
  const has = tickets.some((ticket) =>
    retroFiles.some(
      (file) => file.startsWith(retroPrefix(ticket)) && file.endsWith(".md"),
    ),
  );
  if (has) return null;
  const closes = tickets.map((ticket) => `#${ticket}`).join(", ");
  const add = tickets
    .map((ticket) => `docs/retros/${retroPrefix(ticket)}<slug>.md`)
    .join(" or ");
  return `this PR closes ${closes} but adds no retro: add ${add} (docs/retros/README.md)`;
}
