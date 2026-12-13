// Local slots (ticket 312, ADR 0051): parallel local checks on one machine take turns for the
// CPU, since timing tests fail when too many runs share a 4-core box. A slot is a lock folder
// under the temp folder holding its holder's process id; it is made in a folder of its own and
// renamed into place, so a slot is either free or names its holder, on macOS and Linux alike.
// A slot whose holder has died (a killed run, a closed terminal) is taken over. The harness
// already gives each run its own port, temp folder and tmux socket, so the CPU is all a slot
// guards; at worst a lost race lets one run too many through.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface SlotOptions {
  /** How many runs at once; `localSlots()` by default. */
  slots?: number;
  /** Where the lock folders live; `kf-local-slots` under the temp folder by default. */
  dir?: string;
  /** How often a waiting run looks again, in milliseconds. */
  pollMs?: number;
  /** Told once, when every slot is taken and the run starts waiting. */
  onWait?: (line: string) => void;
}

export interface Slot {
  /** Which slot, from 1. */
  number: number;
  release(): void;
}

/** `KF_LOCAL_SLOTS`, a count of 1 or more; 2 otherwise. */
export function localSlots(
  env: Record<string, string | undefined> = process.env,
): number {
  const count = Number(env.KF_LOCAL_SLOTS);
  return Number.isInteger(count) && count >= 1 ? count : 2;
}

/** Whether a process with this id is running (one we can't signal is still running). */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** The holder's process id and token, or null if the lock is gone or unreadable. */
function holder(lock: string): { pid: number; token: string } | null {
  try {
    const [pid = "", token = ""] = readFileSync(join(lock, "holder"), "utf8").split("\n");
    return Number.isInteger(Number(pid)) && pid !== ""
      ? { pid: Number(pid), token }
      : null;
  } catch {
    return null;
  }
}

/** Puts a lock naming this process at `lock`; false if one is there. */
function place(dir: string, lock: string, token: string): boolean {
  const staging = join(dir, `.staging-${token}`);
  mkdirSync(staging);
  writeFileSync(join(staging, "holder"), `${process.pid}\n${token}\n`);
  try {
    renameSync(staging, lock);
    return true;
  } catch {
    rmSync(staging, { recursive: true, force: true });
    return false;
  }
}

/** Moves a dead holder's lock aside; true if the slot is free now. */
function takeOver(dir: string, lock: string, dead: number): boolean {
  const aside = join(dir, `.dead-${randomUUID()}`);
  try {
    renameSync(lock, aside);
  } catch {
    return false;
  }
  const moved = holder(aside);
  if (moved && moved.pid !== dead) {
    // Another run took the slot between our look and our move: give it back.
    try {
      renameSync(aside, lock);
    } catch {}
    return false;
  }
  rmSync(aside, { recursive: true, force: true });
  return true;
}

function tryTake(dir: string, number: number): Slot | null {
  const lock = join(dir, `slot-${number}`);
  const token = randomUUID();
  let placed = place(dir, lock, token);
  if (!placed) {
    const held = holder(lock);
    if (held && !alive(held.pid) && takeOver(dir, lock, held.pid))
      placed = place(dir, lock, token);
  }
  if (!placed) return null;
  return {
    number,
    release() {
      if (holder(lock)?.token === token) rmSync(lock, { recursive: true, force: true });
    },
  };
}

/** Takes a free slot, waiting for one if every slot is taken. */
export async function takeSlot(options: SlotOptions = {}): Promise<Slot> {
  const slots = options.slots ?? localSlots();
  const dir = options.dir ?? join(tmpdir(), "kf-local-slots");
  const pollMs = options.pollMs ?? 1000;
  const onWait =
    options.onWait ?? ((line: string) => console.error(`local-slot: ${line}`));
  mkdirSync(dir, { recursive: true });
  let told = false;
  for (;;) {
    for (let number = 1; number <= slots; number++) {
      const slot = tryTake(dir, number);
      if (slot) return slot;
    }
    if (!told) {
      onWait(
        `waiting for a free local slot: all ${slots} are taken by other runs (KF_LOCAL_SLOTS)`,
      );
      told = true;
    }
    await new Promise((done) => setTimeout(done, pollMs));
  }
}
