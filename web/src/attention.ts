/** What a Session needs from the Owner, in words and per Idea (#5, ADR 0020). */
import { BellRing, type LucideIcon, MessageCircleQuestion } from "lucide-react";
import type { Idea, Session, SessionAttention } from "../../src/shared/api.ts";
import { isQueued } from "./place.ts";

export const ATTENTION_WORDS: Record<SessionAttention, string> = {
  waiting: "Waiting for you",
  bell: "Rang the bell",
};

export const ATTENTION_ICONS: Record<SessionAttention, LucideIcon> = {
  waiting: MessageCircleQuestion,
  bell: BellRing,
};

/**
 * What the Ideas' Sessions need, by Idea: Waiting where any of its Sessions waits, else a Bell.
 * A Workspace Session belongs to no Idea, so it marks none (ADR 0031).
 */
export function attentionByIdea(
  sessions: readonly Session[],
): Map<string, SessionAttention> {
  const byIdea = new Map<string, SessionAttention>();
  for (const { ideaId, attention } of sessions) {
    if (ideaId === null) continue;
    if (attention && byIdea.get(ideaId) !== "waiting") byIdea.set(ideaId, attention);
  }
  return byIdea;
}

/** How many Sessions are Waiting and how many rang the Bell, somewhere (ticket 452). */
export interface NeedsYou {
  waiting: number;
  bell: number;
}

const NONE: NeedsYou = { waiting: 0, bell: 0 };

/** Adds each Session's attention to its group's tally; Sessions are counted, not Ideas. */
function tally<K>(
  sessions: readonly Session[],
  groupOf: (session: Session) => K | undefined,
): Map<K, NeedsYou> {
  const byGroup = new Map<K, NeedsYou>();
  for (const session of sessions) {
    if (!session.attention) continue;
    const group = groupOf(session);
    if (group === undefined) continue;
    const counts = byGroup.get(group) ?? { ...NONE };
    counts[session.attention] += 1;
    byGroup.set(group, counts);
  }
  return byGroup;
}

/** What needs the Owner in each Workspace, a Workspace Session's included (ADR 0031). */
export function needsYouByWorkspace(
  sessions: readonly Session[],
  ideas: readonly Idea[],
): Map<string, NeedsYou> {
  const workspaceOf = new Map(ideas.map((idea) => [idea.id, idea.workspaceId]));
  return tally(sessions, (session) =>
    session.ideaId === null
      ? (session.workspaceId ?? undefined)
      : workspaceOf.get(session.ideaId),
  );
}

/**
 * What needs the Owner on each Flow of `ideas`, by its id (null for the Stages on no Flow).
 * A Workspace Session, and an Idea in the Idea queue, are on no line.
 */
export function needsYouByFlow(
  sessions: readonly Session[],
  ideas: readonly Idea[],
): Map<string | null, NeedsYou> {
  const flowOf = new Map(
    ideas.filter((idea) => !isQueued(idea)).map((idea) => [idea.id, idea.flowId]),
  );
  return tally(sessions, (session) =>
    session.ideaId === null ? undefined : flowOf.get(session.ideaId),
  );
}

/** How many Sessions need the Owner across every Workspace: the page title's count. */
export function needsYouCount(sessions: readonly Session[]): number {
  return sessions.filter((session) => session.attention !== null).length;
}

/** Each count there is, with its words, Waiting first as it outranks a Bell. */
export function needsYouCounts(
  needs: NeedsYou,
): { kind: SessionAttention; words: string }[] {
  const words: Record<SessionAttention, (count: number) => string> = {
    waiting: (count) => `${count} Waiting`,
    bell: (count) => `${count} ${count === 1 ? "Bell" : "Bells"}`,
  };
  return (["waiting", "bell"] as const)
    .filter((kind) => needs[kind] > 0)
    .map((kind) => ({ kind, words: words[kind](needs[kind]) }));
}

/** Each count in words, Waiting first: "1 Waiting", "2 Bells". */
export function needsYouWords(needs: NeedsYou): string[] {
  return needsYouCounts(needs).map(({ words }) => words);
}
