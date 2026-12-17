/**
 * Carry on after a stop (ADR 0068): a Session k-factory saw running that stops by itself, with
 * nobody closing it, carries on by itself, up to three tries in a row.
 */

import type { HeldSession } from "./tmux.ts";

/** How long after a stop is seen each try waits: the first lets a passing tmux misread pass. */
export const CARRY_ON_TRIES_MS: readonly number[] = [5_000, 60_000, 300_000];

/** A Session that carried on by itself and ran this long starts the count of tries again. */
const SHORT_LIVED_MS = 10 * 60_000;

/** Whose turn a running Session was last seen at: Waiting on a question counts as its own. */
export type SeenTurn = "working" | "yours" | "waiting";

export function seenTurn(held: HeldSession): SeenTurn | null {
  if (held.attention === "waiting") return "waiting";
  return held.turn;
}

/** Whether a Session that isn't running stopped by itself: anything but a clean exit (code 0). */
export function stoppedByItself(held: HeldSession | undefined): boolean {
  if (held?.state === "running") return false;
  return held?.exit?.code !== 0;
}

/** Which try a stop of this Session would be. */
export function nextTry(
  session: { recoveredFrom: string | null; recoveryTry: number; createdAt: number },
  stoppedAt: number,
): number {
  const shortLived = stoppedAt - session.createdAt < SHORT_LIVED_MS;
  return session.recoveredFrom !== null && shortLived ? session.recoveryTry + 1 : 1;
}
