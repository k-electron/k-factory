import type { SessionEnding } from "../../src/shared/api.ts";

/**
 * Whether a Session can be carried on: it stopped by itself and nobody closed it (ticket 149).
 * Apart from `ending.ts`'s hooks, so pure modules such as Home's rows (ticket 472) can ask too.
 */
export const canCarryOn = (ending: SessionEnding | null): boolean =>
  ending?.kind === "exited" || ending?.kind === "stopped";
