// How one hourly update run goes and how it ended (#8, ADR 0019), and how it goes back, code and
// data together, when the new version doesn't answer (ADR 0052). `cli.ts` gives it the real
// steps (git, the build, launchctl, the Snapshots); this only decides their order and the
// outcome, so it is tested on any machine (test/update-lib.test.ts).
import type { UpdateRecord, UpdateStep } from "../src/shared/api.ts";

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
  /** How many migrations the database has had; 0 when there is none. Never throws. */
  schema(): number;
  /** Stops the server, so nothing holds the database. */
  stop(): void;
  /**
   * Puts back the newest Snapshot taken at `schema` since `since`, keeping the database it
   * replaces aside; false when there is no such Snapshot.
   */
  putBackData(schema: number, since: number): boolean;
  /** Starts the stopped server; false when it doesn't answer. */
  start(): Promise<boolean>;
  /** Says which step the run is on, before it runs it, for Settings (ticket 390). */
  step(name: UpdateStep): void;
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
    return { at: now(), ...(await run(steps, now())) };
  } catch (error) {
    const record: Failure =
      error instanceof Failed ? error.record : { reason: String(error) };
    return { at: now(), outcome: "failed", ...record };
  }
}

const UNREADABLE = "git could not read this checkout";

/** Says the step; saying it never stops the run. */
function say(steps: UpdateSteps, name: UpdateStep): void {
  try {
    steps.step(name);
  } catch {
    // Settings shows a step less; the update goes on.
  }
}

async function run(steps: UpdateSteps, startedAt: number): Promise<Outcome> {
  say(steps, "fetch");
  const current = attempt(() => steps.head(), { reason: UNREADABLE });
  const from = short(current);
  const kept = { from, running: from };
  attempt(() => steps.fetch(), { ...kept, reason: "GitHub could not be reached" });
  const next = attempt(() => steps.newest(), { ...kept, reason: UNREADABLE });
  const to = short(next);
  if (next === current) return { outcome: "up-to-date", from };
  say(steps, "build");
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
  const schema = steps.schema();
  say(steps, "restart");
  const answered = await steps.restart().catch(() => false);
  if (!answered) return goBack(steps, { current, from, to, schema, startedAt });
  return { outcome: "updated", from, to };
}

/** Where the run stood when the new version didn't answer. */
interface Moved {
  current: string;
  from: string;
  to: string;
  /** The database's schema before the restart. */
  schema: number;
  startedAt: number;
}

/**
 * Goes back to the commit the run started from after the new version didn't answer, with the
 * data from before the update when the new version migrated it (ADR 0052), and starts the
 * server again. The outcome is a failure either way; it says what went back.
 */
async function goBack(steps: UpdateSteps, moved: Moved): Promise<never> {
  const { current, from, to, schema, startedAt } = moved;
  const noAnswer = `the server did not answer after moving to ${to}`;
  const failed = (reason: string) =>
    new Failed({ from, to, reason: `${noAnswer}, ${reason}` });
  say(steps, "back");
  attempt(
    () => {
      steps.stop();
      steps.rollback(current);
    },
    { from, to, reason: `${noAnswer}, and going back to ${from} failed` },
  );
  const migrated = steps.schema() !== schema;
  const putBack =
    migrated &&
    attempt(() => steps.putBackData(schema, startedAt), {
      from,
      to,
      reason: `${noAnswer}, and putting back its data from before the update failed`,
    });
  if (migrated && !putBack)
    throw failed(
      `and going back to ${from} needs its data from before the update, but no Snapshot of it was found`,
    );
  if (!(await steps.start().catch(() => false)))
    throw failed(`and not after going back to ${from} either`);
  throw new Failed({
    from,
    to,
    running: from,
    reason: `${noAnswer}, so it went back to ${from}${migrated ? " and put back its data from before the update" : ""}`,
  });
}
