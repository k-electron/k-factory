/**
 * The requests the server is answering, and work they left running, so a stop can let them
 * finish before the Store closes.
 */
export class InFlight {
  private readonly running = new Set<Promise<unknown>>();

  /** `handle`, counted while each call runs. */
  wrap<A extends unknown[], R>(handle: (...args: A) => R | Promise<R>) {
    return (...args: A): Promise<R> =>
      this.track(Promise.resolve().then(() => handle(...args)));
  }

  /** `work`, counted until it settles: work a request starts and leaves running, for one. */
  track<R>(work: Promise<R>): Promise<R> {
    this.running.add(work);
    const forget = () => this.running.delete(work);
    work.then(forget, forget);
    return work;
  }

  /** Resolves once every call running now has finished, or after `deadlineMs` regardless. */
  async settled(deadlineMs: number): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<void>((done) => {
      timer = setTimeout(done, deadlineMs);
    });
    await Promise.race([Promise.allSettled([...this.running]), deadline]);
    clearTimeout(timer);
  }
}
