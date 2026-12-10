// How one hourly update run goes and how it ended (#8, ADR 0019). `cli.ts` gives it the real
// steps (git, the build, launchctl); this only decides their order and the outcome, so it is
// tested on any machine (test/update-lib.test.ts).
import type { UpdateRecord } from "../src/shared/api.ts";

export interface UpdateSteps {
  /** The commit the checkout is on. */
  head(): string;
  /** Fetches main; throws when GitHub can't be reached. */
  fetch(): void;
  /** The newest main, once fetched. */
  newest(): string;
  /** Whether the checkout has local changes to tracked files. */
  dirty(): boolean;
  fastForward(): void;
  /** Builds and tests the checkout; throws when either fails. */
  build(): void;
  /** Goes back to `commit` and builds it again. */
  rollback(commit: string): void;
  /** Restarts the server; false when it doesn't answer afterwards. */
  restart(): Promise<boolean>;
}

const short = (commit: string) => commit.slice(0, 7);

/** Runs one update. It never throws: a failure is an outcome, with its reason. */
export async function runUpdate(
  steps: UpdateSteps,
  now: () => number,
): Promise<UpdateRecord> {
  const current = steps.head();
  const from = short(current);
  const failed = (reason: string, to?: string): UpdateRecord => ({
    at: now(),
    outcome: "failed",
    from,
    ...(to === undefined ? {} : { to }),
    reason,
  });
  try {
    steps.fetch();
  } catch {
    return failed("GitHub could not be reached");
  }
  const next = steps.newest();
  const to = short(next);
  if (next === current) return { at: now(), outcome: "up-to-date", from };
  if (steps.dirty())
    return failed("this checkout has local changes, so it was not updated", to);
  steps.fastForward();
  try {
    steps.build();
  } catch {
    steps.rollback(current);
    return failed(
      "the new version did not build or pass its tests, so it was not installed",
      to,
    );
  }
  if (!(await steps.restart()))
    return failed("the server did not answer after the update", to);
  return { at: now(), outcome: "updated", from, to };
}
