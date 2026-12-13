/** Finding a Snapshot and putting it back, on real files (ticket 331, ADR 0052). */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, test } from "vitest";
import { newestSnapshot, putBack, schemaOf } from "../src/server/snapshots.ts";
import { Store } from "../src/server/store.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "kf-snapshots-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const backups = () => join(dir, "backups");
const plant = (name: string) => {
  mkdirSync(backups(), { recursive: true });
  writeFileSync(join(backups(), name), "");
};
const ideaTitles = () => {
  const store = new Store(dir);
  const titles = store.ideas().map((idea) => idea.title);
  store.close();
  return titles;
};

test("the newest Snapshot of a schema since a time is found, and none when there is none", () => {
  plant("before-schema-24-2026-12-13T01-00-00-000Z.db");
  plant("before-schema-24-2026-12-13T02-00-00-000Z.db");
  plant("before-schema-23-2026-12-13T03-00-00-000Z.db");
  plant("failed-2026-12-13T04-00-00-000Z.db");
  const at = (time: string) => Date.parse(`2026-12-13T${time}Z`);

  expect(newestSnapshot(dir, 24, at("00:30:00"))).toBe(
    join(backups(), "before-schema-24-2026-12-13T02-00-00-000Z.db"),
  );
  expect(newestSnapshot(dir, 24, at("02:30:00"))).toBeNull();
  expect(newestSnapshot(dir, 22, 0)).toBeNull();
});

test("putting a Snapshot back keeps the database it replaces, with its WAL, aside", () => {
  const store = new Store(dir);
  const ws = store.createWorkspace("alpha", dir);
  store.createIdea(ws.id, "Dark mode", "");
  store.close();
  mkdirSync(backups());
  const snapshot = join(backups(), "before-schema-24-2026-12-13T01-00-00-000Z.db");
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  db.exec(`VACUUM INTO '${snapshot}'`);
  db.close();
  const later = new Store(dir);
  later.createIdea(ws.id, "Offline mode", "");
  later.close();
  writeFileSync(join(dir, "k-factory.db-wal"), "");
  writeFileSync(join(dir, "k-factory.db-shm"), "");

  putBack(dir, snapshot);

  expect(ideaTitles()).toEqual(["Dark mode"]);
  const aside = readdirSync(backups()).filter((name) => name.startsWith("failed-"));
  expect(aside.map((name) => name.replace(/^failed-[\d-]+T[\d-]+Z/, "failed"))).toEqual([
    "failed.db",
    "failed.db-shm",
    "failed.db-wal",
  ]);
  const kept = new DatabaseSync(join(backups(), aside[0] ?? ""));
  expect(kept.prepare("SELECT title FROM ideas ORDER BY title").all()).toEqual([
    { title: "Dark mode" },
    { title: "Offline mode" },
  ]);
  kept.close();
  expect(existsSync(snapshot)).toBe(true);
});

test("only the last three databases kept aside stay", () => {
  new Store(dir).close();
  plant("before-schema-24-2026-12-13T05-00-00-000Z.db");
  for (const hour of ["01", "02", "03"]) {
    plant(`failed-2026-01-01T${hour}-00-00-000Z.db`);
    plant(`failed-2026-01-01T${hour}-00-00-000Z.db-wal`);
  }

  putBack(dir, join(backups(), "before-schema-24-2026-12-13T05-00-00-000Z.db"));

  const aside = readdirSync(backups()).filter((name) => name.startsWith("failed-"));
  expect(aside.filter((name) => name.startsWith("failed-2026-01-01T01-"))).toEqual([]);
  expect(aside.filter((name) => name.endsWith(".db"))).toHaveLength(3);
});

test("the schema of the data folder's database, or 0 when it has none", () => {
  expect(schemaOf(dir)).toBe(0);
  new Store(dir).close();
  const db = new DatabaseSync(join(dir, "k-factory.db"));
  const { user_version } = db.prepare("PRAGMA user_version").get() as {
    user_version: number;
  };
  db.close();
  expect(user_version).toBeGreaterThan(0);
  expect(schemaOf(dir)).toBe(user_version);
});
