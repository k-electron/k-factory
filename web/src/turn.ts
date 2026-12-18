/** Whose turn a running Session is on, in motion (ticket 354, ADR 0059); its words are in `status.ts`. */
import type { Session } from "../../src/shared/api.ts";

/**
 * Whether the Session is Working: running, not Finished, needing nothing from the Owner, and
 * Claude Code at work on a turn. Live moves only then (design language 3.12).
 */
export function isWorking(session: Session | undefined): boolean {
  return (
    session?.state === "running" &&
    !session.finished &&
    session.attention === null &&
    session.turn === "working"
  );
}

/**
 * Whether the Session's own open action leads its Idea's sheet, as its one default Button
 * (Storyboards 2, 3 and 5): while Claude Code works on a turn or Waits for the Owner. Once the
 * turn is the Owner's, the first Route leads.
 */
export function sessionLeads(session: Session | undefined): boolean {
  return (
    session?.state === "running" &&
    !session.finished &&
    (session.turn === "working" || session.attention === "waiting")
  );
}
