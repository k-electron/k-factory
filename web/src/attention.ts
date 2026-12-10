/** What a Session needs from the Owner, in words and per Idea (#5, ADR 0020). */
import type { Session, SessionAttention } from "../../src/shared/api.ts";

export const ATTENTION_WORDS: Record<SessionAttention, string> = {
  waiting: "Waiting for you",
  bell: "Rang the bell",
};

/** What the Ideas' Sessions need, by Idea: Waiting where any of its Sessions waits, else a Bell. */
export function attentionByIdea(
  sessions: readonly Session[],
): Map<string, SessionAttention> {
  const byIdea = new Map<string, SessionAttention>();
  for (const { ideaId, attention } of sessions) {
    if (attention && byIdea.get(ideaId) !== "waiting") byIdea.set(ideaId, attention);
  }
  return byIdea;
}
