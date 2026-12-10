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
    });
  });

  test("with local changes, it leaves the checkout alone", async () => {
    const { all, ran } = steps(NEW, { dirty: () => true });
    expect(await runUpdate(all, () => AT)).toMatchObject({
      outcome: "failed",
      to: "def5678",
      reason: "this checkout has local changes, so it was not updated",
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
      reason: "the new version did not build or pass its tests, so it was not installed",
    });
    expect(ran).toEqual(["fetch", "fast-forward", `rollback ${OLD}`]);
  });

  test("when the server doesn't answer after the restart, it fails and says so", async () => {
    const { all } = steps(NEW, { restart: async () => false });
    expect(await runUpdate(all, () => AT)).toMatchObject({
      outcome: "failed",
      to: "def5678",
      reason: "the server did not answer after the update",
    });
  });
});
