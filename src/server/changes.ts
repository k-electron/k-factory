/**
 * Tells every open page when the state may have changed, so each Device refetches it and
 * stays current. Mutations announce themselves; a poll catches Sessions that ended on their
 * own, which nothing announces.
 */
import type { TmuxDriver } from "./tmux.ts";

export class Changes {
  private readonly listeners = new Set<() => void>();
  private timer: NodeJS.Timeout | undefined;
  private lastPanes = "";

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(): void {
    for (const listener of this.listeners) listener();
  }

  /**
   * Polls tmux every `intervalMs` and announces a change when a Session starts, exits or
   * closes, or starts or stops needing the Owner (#5).
   */
  watchSessions(tmux: TmuxDriver, intervalMs: number): void {
    const poll = async () => {
      const panes = [...(await tmux.held())]
        .map(([id, { state, attention }]) => `${id}:${state}:${attention}`)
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
    clearInterval(this.timer);
    this.listeners.clear();
  }
}
