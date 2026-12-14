/**
 * Closing the harness removes its folder only once what its Sessions ran has ended (ticket 613).
 * Killing the tmux server returns before the programs in its panes have gone, and one still
 * writing into the folder made removing it fail with ENOTEMPTY on a busy macOS Host.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { eventually, startHarness } from "./harness.ts";

/**
 * Stands in for a Claude Code that tmux's hang-up and stop signal catch mid-write: it goes on
 * writing into the folder `$0` for a moment after tmux has gone, then marks `$1` as done.
 */
const LATE_WRITER = [
  "trap 'gone=1' HUP TERM",
  ': > "$0.ready"',
  'while [ -z "$gone" ]; do sleep 0.05; done',
  "i=0",
  'while [ "$i" -lt 20 ]; do mkdir -p "$0"; : > "$0/$i"; sleep 0.02; i=$((i + 1)); done',
  ': > "$1"',
].join("\n");

test("closing waits for a Session's programs to end before removing the folder", async () => {
  const h = await startHarness();
  const late = join(h.root, "late");
  // Outside the harness's folder, so closing the harness leaves it.
  const marks = mkdtempSync(join(tmpdir(), "kf-marks-"));
  const done = join(marks, "done");
  await promisify(execFile)("tmux", [
    "-L",
    h.tmux.socket,
    "new-session",
    "-d",
    "-s",
    "late-writer",
    "--",
    "/bin/sh",
    "-c",
    LATE_WRITER,
    late,
    done,
  ]);
  try {
    await eventually(() => expect(existsSync(`${late}.ready`)).toBe(true));

    await h.close();

    await eventually(() => expect(existsSync(done)).toBe(true));
    expect(existsSync(h.root)).toBe(false);
  } finally {
    rmSync(marks, { recursive: true, force: true });
    // Without the fix the writer puts the folder back; this test made it, so it goes too.
    rmSync(h.root, { recursive: true, force: true });
  }
});
