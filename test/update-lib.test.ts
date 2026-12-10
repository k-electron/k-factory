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
    expect(ran).toEqual(["fetch"]);
  });

  test("with a newer main, it moves there, builds, restarts and says from and to", async () => {
    const { all, ran } = steps();
    expect(await runUpdate(all, () => AT)).toEqual({
      at: AT,
      outcome: "updated",
      from: "abc1234",
      to: "def5678",
    });
    expect(ran).toEqual(["fetch", "fast-forward", "build", "restart"]);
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

  test("when the server doesn't answer after the restart, it says the checkout moved", async () => {
    const { all } = steps(NEW, { restart: async () => false });
    const record = await runUpdate(all, () => AT);
    expect(record).toMatchObject({
      outcome: "failed",
      to: "def5678",
      reason: "the server did not answer after moving to def5678",
    });
    expect(record).not.toHaveProperty("running");
  });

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
        "the server did not answer after moving to def5678",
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
});
