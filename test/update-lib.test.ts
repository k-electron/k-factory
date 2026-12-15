import { describe, expect, test } from "vitest";
import { runUpdate, type UpdateSteps } from "../scripts/update-lib.ts";

const AT = 1_765_000_000_000;
const OLD = "abc1234aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const NEW = "def5678bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

/** Steps that all succeed, from OLD to `newest`, recording what ran. */
function steps(newest = NEW, change: Partial<UpdateSteps> = {}) {
  const ran: string[] = [];
  const all: UpdateSteps = {
    head: () => OLD,
    fetch: () => void ran.push("fetch"),
    newest: () => newest,
    dirty: () => false,
    fastForward: () => void ran.push("fast-forward"),
    build: () => void ran.push("build"),
    rollback: (to) => void ran.push(`rollback ${to}`),
    restart: async () => {
      ran.push("restart");
      return true;
    },
    schema: () => 24,
    stop: () => void ran.push("stop"),
    putBackData: (schema, since) => {
      ran.push(`put back ${schema} since ${since}`);
      return true;
    },
    start: async () => {
      ran.push("start");
      return true;
    },
    step: (name) => void ran.push(`step ${name}`),
    ...change,
  };
  return { all, ran };
}

describe("an update run (#8)", () => {
  test("already on the newest main, it changes nothing and says so", async () => {
    const { all, ran } = steps(OLD);
    expect(await runUpdate(all, () => AT)).toEqual({
      at: AT,
      outcome: "up-to-date",
      from: "abc1234",
    });
    expect(ran).toEqual(["step fetch", "fetch"]);
  });

  test("with a newer main, it moves there, builds, restarts and says from and to", async () => {
    const { all, ran } = steps();
    expect(await runUpdate(all, () => AT)).toEqual({
      at: AT,
      outcome: "updated",
      from: "abc1234",
      to: "def5678",
    });
    expect(ran).toEqual([
      "step fetch",
      "fetch",
      "step build",
      "fast-forward",
      "build",
      "step restart",
      "restart",
    ]);
  });

  test("when GitHub can't be reached, it fails and says so", async () => {
    const { all } = steps(NEW, {
      fetch: () => {
        throw new Error("Could not resolve host");
      },
    });
    expect(await runUpdate(all, () => AT)).toEqual({
      at: AT,
      outcome: "failed",
      from: "abc1234",
      reason: "GitHub could not be reached",
      running: "abc1234",
    });
  });

  test("with local changes, it leaves the checkout alone", async () => {
    const { all, ran } = steps(NEW, { dirty: () => true });
    expect(await runUpdate(all, () => AT)).toMatchObject({
      outcome: "failed",
      to: "def5678",
      reason: "this checkout has local changes, so it was not updated",
      running: "abc1234",
    });
    expect(ran).toEqual(["fetch"]);
  });

  test("when the new version doesn't build or pass its tests, it goes back", async () => {
    const { all, ran } = steps(NEW, {
      build: () => {
        throw new Error("tests failed");
      },
    });
    expect(await runUpdate(all, () => AT)).toMatchObject({
      outcome: "failed",
      from: "abc1234",
      to: "def5678",
      reason: "the new version did not build or pass its tests",
      running: "abc1234",
    });
    expect(ran).toEqual(["fetch", "fast-forward", `rollback ${OLD}`]);
  });

  const noAnswer = { restart: async () => false };

  test("when the server doesn't answer after the restart, it goes back to the old commit and starts it (ticket 331)", async () => {
    const { all, ran } = steps(NEW, noAnswer);
    expect(await runUpdate(all, () => AT)).toEqual({
      at: AT,
      outcome: "failed",
      from: "abc1234",
      to: "def5678",
      reason:
        "the server did not answer after moving to def5678, so it went back to abc1234",
      running: "abc1234",
    });
    expect(ran).toEqual([
      "fetch",
      "fast-forward",
      "build",
      "stop",
      `rollback ${OLD}`,
      "start",
    ]);
  });

  test("when the new version migrated the database, its Snapshot goes back with the code (ticket 331)", async () => {
    const schemas = [24, 25];
    const { all, ran } = steps(NEW, { ...noAnswer, schema: () => schemas.shift() ?? 25 });
    expect(await runUpdate(all, () => AT)).toMatchObject({
      outcome: "failed",
      reason:
        "the server did not answer after moving to def5678, so it went back to abc1234 and put back its data from before the update",
      running: "abc1234",
    });
    expect(ran).toEqual([
      "fetch",
      "fast-forward",
      "build",
      "stop",
      `rollback ${OLD}`,
      `put back 24 since ${AT}`,
      "start",
    ]);
  });

  test("with no Snapshot to put back, it says so and doesn't start code older than the data (ticket 331)", async () => {
    const schemas = [24, 25];
    const { all, ran } = steps(NEW, {
      ...noAnswer,
      schema: () => schemas.shift() ?? 25,
      putBackData: () => false,
    });
    const record = await runUpdate(all, () => AT);
    expect(record).toMatchObject({
      outcome: "failed",
      reason:
        "the server did not answer after moving to def5678, and going back to abc1234 needs its data from before the update, but no Snapshot of it was found",
    });
    expect(record).not.toHaveProperty("running");
    expect(ran).not.toContain("start");
  });

  test("when the old commit doesn't answer either, it says so (ticket 331)", async () => {
    const record = await runUpdate(
      steps(NEW, { ...noAnswer, start: async () => false }).all,
      () => AT,
    );
    expect(record).toMatchObject({
      outcome: "failed",
      reason:
        "the server did not answer after moving to def5678, and not after going back to abc1234 either",
    });
    expect(record).not.toHaveProperty("running");
  });

  /** A database the new version migrated: one schema before the restart, the next after. */
  const migrating = () => {
    let schema = 24;
    return () => schema++;
  };

  const boom = () => {
    throw new Error("boom");
  };

  test("a step that throws is a failure with a reason, never an exception (ADR 0019)", async () => {
    for (const [change, reason, running] of [
      [{ head: boom }, "git could not read this checkout", undefined],
      [{ newest: boom }, "git could not read this checkout", "abc1234"],
      [{ dirty: boom }, "git could not read this checkout", "abc1234"],
      [
        { fastForward: boom },
        "main could not be fast-forwarded onto this checkout, so it was not updated",
        "abc1234",
      ],
      [
        { build: boom, rollback: boom },
        "the new version did not build or pass its tests, and going back to abc1234 failed",
        undefined,
      ],
      [
        { restart: () => Promise.reject(new Error("launchctl")) },
        "the server did not answer after moving to def5678, so it went back to abc1234",
        "abc1234",
      ],
      [
        { restart: async () => false, rollback: boom },
        "the server did not answer after moving to def5678, and going back to abc1234 failed",
        undefined,
      ],
      [
        { restart: async () => false, stop: boom },
        "the server did not answer after moving to def5678, and going back to abc1234 failed",
        undefined,
      ],
      [
        { restart: async () => false, schema: migrating(), putBackData: boom },
        "the server did not answer after moving to def5678, and putting back its data from before the update failed",
        undefined,
      ],
      [
        {
          restart: async () => false,
          start: () => Promise.reject(new Error("launchctl")),
        },
        "the server did not answer after moving to def5678, and not after going back to abc1234 either",
        undefined,
      ],
    ] as const) {
      const record = await runUpdate(steps(NEW, change).all, () => AT);
      expect(record, reason).toMatchObject({ at: AT, outcome: "failed", reason });
      expect(record.outcome === "failed" && record.running, reason).toBe(
        running ?? undefined,
      );
    }
  });

  test("it says which step it is on, for Settings' Progress (ticket 390)", async () => {
    const { all, ran } = steps();
    await runUpdate(all, () => AT);
    expect(ran.filter((line) => line.startsWith("step"))).toEqual([
      "step fetch",
      "step build",
      "step restart",
    ]);
    // Each step is said before it runs.
    expect(ran.indexOf("step build")).toBeLessThan(ran.indexOf("fast-forward"));
    expect(ran.indexOf("step restart")).toBeLessThan(ran.indexOf("restart"));
  });

  test("going back is a step of its own (ticket 390)", async () => {
    const { all, ran } = steps(NEW, { restart: async () => false });
    await runUpdate(all, () => AT);
    expect(ran.filter((line) => line.startsWith("step")).at(-1)).toBe("step back");
    expect(ran.indexOf("step back")).toBeLessThan(ran.indexOf("stop"));
  });

  test("on the newest main already, getting main is the only step (ticket 390)", async () => {
    const { all, ran } = steps(OLD);
    await runUpdate(all, () => AT);
    expect(ran.filter((line) => line.startsWith("step"))).toEqual(["step fetch"]);
  });
});
