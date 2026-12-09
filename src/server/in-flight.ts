/** The requests the server is answering, so a stop can let them finish before the Store closes. */
export class InFlight {
  private readonly running = new Set<Promise<unknown>>();

  /** `handle`, counted while each call runs. */
  wrap<A extends unknown[], R>(handle: (...args: A) => R | Promise<R>) {
    return (...args: A): Promise<R> => {
      const answer = Promise.resolve().then(() => handle(...args));
      this.running.add(answer);
      const forget = () => this.running.delete(answer);
      answer.then(forget, forget);
      return answer;
    };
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
