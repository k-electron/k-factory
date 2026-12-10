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

  /**
   * Resolves once nothing is running, counting work that running work starts meanwhile, or
   * after `deadlineMs` regardless.
   */
  async settled(deadlineMs: number): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    let late = false;
    const deadline = new Promise<void>((done) => {
      timer = setTimeout(() => {
        late = true;
        done();
      }, deadlineMs);
    });
    while (this.running.size > 0 && !late) {
      await Promise.race([Promise.allSettled([...this.running]), deadline]);
    }
    clearTimeout(timer);
  }
}
