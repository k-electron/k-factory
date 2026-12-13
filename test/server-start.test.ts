/** How the server's own start (`src/server/main.ts`) ends when it can't open its data. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, test } from "vitest";
import { Store } from "../src/server/store.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-start-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test("on a database a newer version wrote, the server says why in one message and exits 1 (ticket 330)", () => {
  new Store(dir).close();
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec("PRAGMA user_version = 999");
  db.close();

  const started = spawnSync(process.execPath, ["src/server/main.ts"], {
    encoding: "utf8",
    timeout: 10_000,
    env: {
      ...process.env,
      K_FACTORY_DATA_DIR: dir,
      K_FACTORY_PORT: "0",
      K_FACTORY_ALLOWED_LOGIN: "someone@example.com",
      K_FACTORY_TMUX_SOCKET: `kf-start-${process.pid}`,
    },
  });
  expect(started.status).toBe(1);
  expect(started.stderr).toMatch(/^k-factory: .*schema 999/);
  expect(started.stderr).not.toMatch(/\n\s+at /);
});
