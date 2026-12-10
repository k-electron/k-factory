import { useState } from "react";
import type { Session, SessionEnding } from "../../src/shared/api.ts";
import { api } from "./api";
import { navigate } from "./route";

/** Why a Session stopped, in a sentence for its page or its row (ticket 149). */
export function endingWords(ending: SessionEnding): string {
  switch (ending.kind) {
    case "exited":
      if (ending.code !== null) return `Its exit code was ${ending.code}.`;
      if (ending.signal !== null) return `It was ended by signal ${ending.signal}.`;
      return "";
    case "stopped":
      return "tmux or the Host went away, so its terminal is gone. Its conversation is kept.";
    case "closed":
      return "It was closed.";
  }
}

/** What a Session whose resume found no conversation says, on its page and its row (ticket 150). */
export const LOST_CONVERSATION_WORDS =
  "Its conversation couldn't be found, so this is a new one.";

/** Whether a Session can be carried on: it stopped by itself and nobody closed it (ticket 149). */
export const canCarryOn = (ending: SessionEnding | null): boolean =>
  ending?.kind === "exited" || ending?.kind === "stopped";

const STATE_LABELS: Record<Session["state"], string> = {
  running: "Running",
  exited: "Exited",
  stopped: "Stopped",
};

/** A Session's label in the History: a stopped one that was closed reads Closed (ticket 149). */
export const sessionLabel = (session: Session | undefined): string =>
  session?.ending?.kind === "closed"
    ? "Closed"
    : STATE_LABELS[session?.state ?? "stopped"];

/**
 * Carry on for Session `sessionId`: opens the new Session's terminal, or keeps the server's
 * reason it could not (ticket 149).
 */
export function useCarryOn(sessionId: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const carryOn = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const carried = await api.carryOn(sessionId);
      navigate({ page: "terminal", sessionId: carried.sessionId });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { carryOn, busy, error };
}
