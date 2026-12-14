/** What a Session needs from the Owner, in words and per Idea (#5, ADR 0020). */
import { BellRing, type LucideIcon, MessageCircleQuestion } from "lucide-react";
import type {
  AppState,
  Idea,
  Session,
  SessionAttention,
  Workspace,
} from "../../src/shared/api.ts";
import { canCarryOn } from "./carryOn.ts";
import { useIsWide } from "./hooks.ts";
import { isQueued } from "./place.ts";
import { navigate, type Route } from "./route.ts";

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

/**
 * The Session each Idea's Answer opens (ticket 178): a Waiting one before one that rang the Bell,
 * the longest needing the Owner first, as Home's rows are ordered.
 */
export function answerByIdea(sessions: readonly Session[]): Map<string, Session> {
  const byIdea = new Map<string, Session>();
  for (const session of [...sessions].sort(answerOrder)) {
    if (session.ideaId === null || session.attention === null) continue;
    if (!byIdea.has(session.ideaId)) byIdea.set(session.ideaId, session);
  }
  return byIdea;
}

/** Waiting before the Bell, then the older first. */
export function answerOrder(a: Session, b: Session): number {
  const rank = (session: Session) => (session.attention === "waiting" ? 0 : 1);
  return rank(a) - rank(b) || a.createdAt - b.createdAt;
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

/**
 * Why a Session has a row on Home (tickets 471, 472): Waiting, ended by itself (Exited or
 * Stopped, so it offers Carry on), or a Bell, in that order of urgency.
 */
export type NeedsYouKind = "waiting" | "ended" | "bell";

/** One row of Home's Needs you list: a Session, with the Idea and Workspace it names. */
export interface NeedsYouRow {
  kind: NeedsYouKind;
  session: Session;
  /** Its Idea; none for a Workspace Session, such as Skills setup's (ADR 0031). */
  idea: Idea | undefined;
  workspace: Workspace;
}

const KIND_ORDER: readonly NeedsYouKind[] = ["waiting", "ended", "bell"];

/**
 * What needs the Owner across every Workspace, one row per Session, for Home (ticket 471,
 * Storyboard 1): Waiting first, then an Idea's Session that ended by itself, then Bells; within a
 * kind, Home's order of Workspaces, then the oldest Session first, since the Host doesn't record
 * when a wait began or a Session ended. A closed Session needs nothing, nor does a Done Idea's
 * (Finish asked about its Sessions) or a Workspace Session that ended (Skills setup ends so).
 */
export function needsYouRows(
  state: Pick<AppState, "sessions" | "ideas" | "workspaces">,
): NeedsYouRow[] {
  const ideas = new Map(state.ideas.map((idea) => [idea.id, idea]));
  const workspaceOrder = new Map(state.workspaces.map((each, index) => [each.id, index]));
  const rows: NeedsYouRow[] = [];
  for (const session of state.sessions) {
    const idea = session.ideaId === null ? undefined : ideas.get(session.ideaId);
    const kind: NeedsYouKind | null =
      session.attention ??
      (idea && idea.doneAt === null && canCarryOn(session.ending) ? "ended" : null);
    if (!kind) continue;
    const workspaceId = idea?.workspaceId ?? session.workspaceId;
    const workspace = state.workspaces.find((each) => each.id === workspaceId);
    if (!workspace || (session.ideaId !== null && !idea)) continue;
    rows.push({ kind, session, idea, workspace });
  }
  const order = (row: NeedsYouRow) => workspaceOrder.get(row.workspace.id) ?? 0;
  return rows.sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      order(a) - order(b) ||
      a.session.createdAt - b.session.createdAt,
  );
}

/**
 * Where a Session's Answer or Open Session goes (tickets 454, 471, 178; Storyboard 3): on a phone,
 * a Waiting or Bell Session's page in the Reading view, which opens at its end, where the question
 * is, its notice leading to the terminal for a dialog (ADR 0035). On a `wide` screen, and for a
 * Session that needs nothing, the Device's own view. The address names the view, so the
 * Device's choice of view isn't changed (design language 3.9).
 */
export function answerPlace(session: Session, wide: boolean): Route {
  return session.attention !== null && !wide
    ? { page: "terminal", sessionId: session.id, view: "reading" }
    : { page: "terminal", sessionId: session.id };
}

/**
 * Goes to a Session's Answer place for this screen's width, carrying its Idea's name to the
 * Session's title where `ideaId` is given (ticket 189).
 */
export function useAnswer(): (session: Session, ideaId?: string) => void {
  const wide = useIsWide();
  return (session, ideaId) => navigate(answerPlace(session, wide), null, ideaId);
}

/** The word on a Session's Answer or Open Session, the same on Home and in the Idea's sheet. */
export function answerWords(session: Session): string {
  return session.attention === "waiting" ? "Answer" : "Open Session";
}
