/**
 * Tells every open page when the state may have changed, so each Device refetches it and
 * stays current. Mutations announce themselves; a poll catches Sessions that ended on their
 * own, which nothing announces.
 */
import type { HeldSession } from "./tmux.ts";

export class Changes {
  private readonly listeners = new Set<() => void>();
  private readonly transcriptListeners = new Set<(sessionId: string) => void>();
  private timer: NodeJS.Timeout | undefined;
  private lastPanes = "";
  private stopped = false;

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(): void {
    for (const listener of this.listeners) listener();
  }

  /** Hears of each change to a Session's Transcript that a Device reads (ticket 143). */
  subscribeTranscripts(listener: (sessionId: string) => void): () => void {
    this.transcriptListeners.add(listener);
    return () => this.transcriptListeners.delete(listener);
  }

  /** Tells every Device reading Session `sessionId` that its Transcript changed. */
  transcriptChanged(sessionId: string): void {
    for (const listener of this.transcriptListeners) listener(sessionId);
  }

  /**
   * Reads the Sessions tmux holds every `intervalMs` and announces a change when a Session
   * starts, exits or closes, starts or stops needing the Owner (#5), or its status line
   * reports, or it stops on the rate limit (ticket 166).
   */
  watchSessions(
    held: () => Promise<ReadonlyMap<string, HeldSession>>,
    intervalMs: number,
  ): void {
    const poll = async () => {
      let sessions: ReadonlyMap<string, HeldSession>;
      try {
        sessions = await held();
      } catch (error) {
        // A read still in flight when the server stops finds the store closed.
        if (this.stopped) return;
        throw error;
      }
      const panes = [...sessions]
        .map(
          ([
            id,
            { state, attention, turn, conversationNotFound, context, plan, limitedAt },
          ]) =>
            // Readings carry whole seconds, so two in one second differ only in their numbers.
            `${id}:${state}:${attention}:${turn}:${conversationNotFound}:${JSON.stringify(context)}:${JSON.stringify(plan)}:${limitedAt}`,
        )
        .sort()
        .join(",");
      if (panes !== this.lastPanes) {
        this.lastPanes = panes;
        this.notify();
      }
    };
    void poll();
    this.timer = setInterval(() => void poll(), intervalMs);
  }

  stop(): void {
    this.stopped = true;
    clearInterval(this.timer);
    this.listeners.clear();
    this.transcriptListeners.clear();
  }
}
