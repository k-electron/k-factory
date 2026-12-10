import type { SessionEnding } from "../../src/shared/api.ts";

/** Why a Session stopped, in a sentence for its page or its row (#149). */
export function endingWords(ending: SessionEnding): string {
  switch (ending.kind) {
    case "exited":
      if (ending.code !== null) return `Its exit code was ${ending.code}.`;
      if (ending.signal !== null) return `It was ended by signal ${ending.signal}.`;
      return "";
    case "lost":
      return "tmux or the Host went away, so its terminal is gone. Its conversation is kept.";
    case "closed":
      return "It was closed.";
  }
}

/** Whether a Session can be carried on: it stopped by itself and nobody closed it (#149). */
export const canCarryOn = (ending: SessionEnding | null): boolean =>
  ending?.kind === "exited" || ending?.kind === "lost";
