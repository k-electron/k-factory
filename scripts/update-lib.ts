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

/** An outcome before its time is stamped. */
type Outcome = UpdateRecord extends infer R
  ? R extends unknown
    ? Omit<R, "at">
    : never
  : never;
type Failure = Omit<Extract<UpdateRecord, { outcome: "failed" }>, "at" | "outcome">;

/** A failed run, thrown out of `run` and turned into its record by `runUpdate`. */
class Failed extends Error {
  readonly record: Failure;
  constructor(record: Failure) {
    super(record.reason);
    this.record = record;
  }
}

/** Runs `step`; when it throws, the run fails with `record`. */
function attempt<T>(step: () => T, record: Failure): T {
  try {
    return step();
  } catch {
    throw new Failed(record);
  }
}

/** Runs one update. It never throws: a failure is an outcome, with its reason. */
export async function runUpdate(
  steps: UpdateSteps,
  now: () => number,
): Promise<UpdateRecord> {
  try {
    return { at: now(), ...(await run(steps)) };
  } catch (error) {
    const record: Failure =
      error instanceof Failed ? error.record : { reason: String(error) };
    return { at: now(), outcome: "failed", ...record };
  }
}

const UNREADABLE = "git could not read this checkout";

async function run(steps: UpdateSteps): Promise<Outcome> {
  const current = attempt(() => steps.head(), { reason: UNREADABLE });
  const from = short(current);
  const kept = { from, running: from };
  attempt(() => steps.fetch(), { ...kept, reason: "GitHub could not be reached" });
  const next = attempt(() => steps.newest(), { ...kept, reason: UNREADABLE });
  const to = short(next);
  if (next === current) return { outcome: "up-to-date", from };
  if (attempt(() => steps.dirty(), { ...kept, reason: UNREADABLE }))
    throw new Failed({
      ...kept,
      to,
      reason: "this checkout has local changes, so it was not updated",
    });
  attempt(() => steps.fastForward(), {
    ...kept,
    to,
    reason: "main could not be fast-forwarded onto this checkout, so it was not updated",
  });
  try {
    steps.build();
  } catch {
    const failedBuild = "the new version did not build or pass its tests";
    attempt(() => steps.rollback(current), {
      from,
      to,
      reason: `${failedBuild}, and going back to ${from} failed`,
    });
    throw new Failed({ ...kept, to, reason: failedBuild });
  }
  const noAnswer = {
    from,
    to,
    reason: `the server did not answer after moving to ${to}`,
  };
  const answered = await steps.restart().catch(() => false);
  if (!answered) throw new Failed(noAnswer);
  return { outcome: "updated", from, to };
}
