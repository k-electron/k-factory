/**
 * The Session page's one notice (ticket 174, design language 3.2): at most one shows at a time,
 * the most urgent first. The Session's own end comes first (Stopped, Exited, then ended with its
 * terminal gone), then a lost conversation, then Waiting's notice over the Reading view. The rest
 * wait, and show once the one before is dealt with. Limited and the Host's notice keep their own
 * places: Limited shows only when this is null, and the Host's outranks them all.
 */
export type SessionNotice =
  | "stopped"
  | "exited"
  | "ended"
  | "conversation-lost"
  | "waiting";

/** What the Session page knows that could need a notice. */
export interface SessionNoticeFacts {
  /** tmux or the Host went away, so its terminal is gone. */
  stopped: boolean;
  /** Claude Code exited while its terminal is still there. */
  exited: boolean;
  /** The terminal has gone without a Stop. */
  ended: boolean;
  /** Its resume found no conversation, and the Owner hasn't dismissed that here. */
  conversationLost: boolean;
  /** Waiting, with the Reading view showing (the terminal shows the question itself). */
  waitingInReading: boolean;
}

const RANK: readonly [SessionNotice, keyof SessionNoticeFacts][] = [
  ["stopped", "stopped"],
  ["exited", "exited"],
  ["ended", "ended"],
  ["conversation-lost", "conversationLost"],
  ["waiting", "waitingInReading"],
];

/** The one notice the Session page shows, or null for none of its own. */
export function sessionNotice(facts: SessionNoticeFacts): SessionNotice | null {
  return RANK.find(([, fact]) => facts[fact])?.[0] ?? null;
}
