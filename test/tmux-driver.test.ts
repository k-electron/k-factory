import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { TmuxDriver } from "../src/server/tmux.ts";

/**
 * Ticket 207: a new Session waits out a tmux server that is still going, and only that. A
 * stand-in `tmux` first on the PATH fails each call with a given message a given number of times,
 * then succeeds, and counts its calls.
 */
let bin: string;
const realPath = process.env.PATH;
beforeEach(() => {
  bin = mkdtempSync(join(tmpdir(), "kf-tmux-driver-"));
  writeFileSync(join(bin, "calls"), "");
  writeFileSync(
    join(bin, "tmux"),
    [
      "#!/bin/sh",
      `echo >> "${bin}/calls"`,
      `failures=$(cat "${bin}/failures")`,
      `calls=$(wc -l < "${bin}/calls")`,
      'if [ "$failures" -lt 0 ] || [ "$calls" -le "$failures" ]; then',
      `  cat "${bin}/message" >&2`,
      "  exit 1",
      "fi",
    ].join("\n"),
    { mode: 0o755 },
  );
  process.env.PATH = `${bin}:${realPath}`;
});
afterEach(() => {
  process.env.PATH = realPath;
  rmSync(bin, { recursive: true, force: true });
});

/** tmux answers `message` the first `failures` times (every time when negative). */
function tmuxFails(message: string, failures: number): void {
  writeFileSync(join(bin, "message"), message);
  writeFileSync(join(bin, "failures"), String(failures));
}

function tmuxCalls(): number {
  return readFileSync(join(bin, "calls"), "utf8").length;
}

function startSession(): Promise<void> {
  return new TmuxDriver("kf-driver-test").createSession("one", bin, "true", []);
}

describe("a new Session and a tmux server that is still going (ticket 207)", () => {
  test("is started once the going server has gone", async () => {
    tmuxFails("lost server", 2);
    await startSession();
    expect(tmuxCalls()).toBe(3);
  });

  test("fails with tmux's own error when the server has not gone after 5 s", async () => {
    tmuxFails("server exited unexpectedly", -1);
    const started = Date.now();
    await expect(startSession()).rejects.toMatchObject({
      stderr: "server exited unexpectedly",
    });
    expect(Date.now() - started).toBeGreaterThanOrEqual(5000);
    expect(tmuxCalls()).toBeGreaterThan(1);
  }, 15_000);

  test("fails at once when tmux turns it away for any other reason", async () => {
    tmuxFails("duplicate session: kf-one", -1);
    await expect(startSession()).rejects.toMatchObject({
      stderr: "duplicate session: kf-one",
    });
    expect(tmuxCalls()).toBe(1);
  });
});
