import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { localSlots, takeSlot } from "../scripts/local-slot.ts";

/**
 * Ticket 312 (spec 309, ADR 0051): local checks run in one of a few slots, so parallel runs on
 * one machine take turns for the CPU instead of starving each other's timing tests. A slot is a
 * lock folder under the temp folder; a run whose holder died frees its slot.
 */

const fresh = () => mkdtempSync(join(tmpdir(), "kf-slots-test-"));

/** Settles to "waiting" if `promise` hasn't settled within `ms`. */
const within = <T>(promise: Promise<T>, ms: number) =>
  Promise.race([
    promise,
    new Promise<"waiting">((done) => setTimeout(() => done("waiting"), ms)),
  ]);

describe("local slots (ticket 312)", () => {
  test("two runs hold a slot at once, and a third waits for one to be released", async () => {
    const dir = fresh();
    const said: string[] = [];
    const first = await takeSlot({ dir, slots: 2, pollMs: 20 });
    const second = await takeSlot({ dir, slots: 2, pollMs: 20 });
    expect([first.number, second.number].sort()).toEqual([1, 2]);

    const third = takeSlot({
      dir,
      slots: 2,
      pollMs: 20,
      onWait: (line) => said.push(line),
    });
    expect(await within(third, 300)).toBe("waiting");
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/waiting for a free local slot/);

    first.release();
    const taken = await within(third, 2000);
    expect(taken).not.toBe("waiting");
    expect(taken === "waiting" ? 0 : taken.number).toBe(first.number);
    second.release();
    if (taken !== "waiting") taken.release();
  });

  test("a run whose holder died takes its slot without waiting", async () => {
    const dir = fresh();
    const holder = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { takeSlot } from ${JSON.stringify(resolve("scripts/local-slot.ts"))};
         await takeSlot({ dir: ${JSON.stringify(dir)}, slots: 1 });
         console.log("held");
         setInterval(() => {}, 1000);`,
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    await new Promise<void>((done, failed) => {
      holder.stdout.on("data", (chunk: Buffer) => {
        if (chunk.toString().includes("held")) done();
      });
      holder.on("exit", () => failed(new Error("the holder exited before holding")));
    });
    const gone = new Promise((done) => holder.on("exit", done));
    holder.kill("SIGKILL");
    await gone;

    const said: string[] = [];
    const slot = await within(
      takeSlot({ dir, slots: 1, pollMs: 20, onWait: (line) => said.push(line) }),
      2000,
    );
    expect(slot).not.toBe("waiting");
    expect(said).toEqual([]);
    if (slot !== "waiting") slot.release();
  });

  test("a released slot can be taken again at once", async () => {
    const dir = fresh();
    const slot = await takeSlot({ dir, slots: 1 });
    slot.release();
    const again = await within(takeSlot({ dir, slots: 1, pollMs: 20 }), 500);
    expect(again).not.toBe("waiting");
    if (again !== "waiting") again.release();
  });

  test("KF_LOCAL_SLOTS sets how many slots there are, 2 when unset or not a count", () => {
    expect(localSlots({})).toBe(2);
    expect(localSlots({ KF_LOCAL_SLOTS: "3" })).toBe(3);
    expect(localSlots({ KF_LOCAL_SLOTS: "1" })).toBe(1);
    expect(localSlots({ KF_LOCAL_SLOTS: "0" })).toBe(2);
    expect(localSlots({ KF_LOCAL_SLOTS: "two" })).toBe(2);
  });
});
