/**
 * Tells every open page when the state may have changed, so each Device refetches it and
 * stays current. Mutations announce themselves; a poll catches Sessions that ended on their
 * own, which nothing announces.
 */
import type { HeldSession } from "./tmux.ts";

export class Changes {
  private readonly listeners = new Set<() => void>();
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

  /**
   * Reads the Sessions tmux holds every `intervalMs` and announces a change when a Session
   * starts, exits or closes, or starts or stops needing the Owner (#5).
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
        // A fallback's conversation reporting itself is news too: it was lost (#150).
        .map(
          ([id, { state, attention, fellBack, conversation }]) =>
            `${id}:${state}:${attention}:${fellBack ? conversation : ""}`,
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
  }
}
