/**
 * Snapshots of the database, kept in the data folder's `backups/` (ADR 0052). The Store takes
 * one before any pending migration runs, so a migration gone wrong, or an Update that has to go
 * back, has the database as it was. Only the last few are kept, and they live inside the data
 * folder, so `uninstall --purge` removes them with the rest (PRINCIPLES.md 10).
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

/** How many Snapshots stay; the oldest goes first. */
export const SNAPSHOTS_KEPT = 3;

const FOLDER = "backups";
const SNAPSHOT = /^before-schema-\d+-(\d{4}-\d\d-\d\dT[\d-]+Z)\.db$/;

/** The folder the Snapshots are in. */
export function snapshotsFolder(dataDir: string): string {
  return join(dataDir, FOLDER);
}

/** A time as it reads in a file name: ISO 8601 with `-` for `:` and `.`, so names sort by it. */
function stampOf(at: number): string {
  return new Date(at).toISOString().replace(/[:.]/g, "-");
}

/** A Snapshot in the folder: its file name and its stamp. */
interface Snapshot {
  name: string;
  stamp: string;
}

/** The Snapshots in the folder, oldest first. Other files are not Snapshots. */
function snapshotsIn(dataDir: string): Snapshot[] {
  let names: string[];
  try {
    names = readdirSync(snapshotsFolder(dataDir));
  } catch {
    return [];
  }
  return names
    .flatMap((name) => {
      const match = SNAPSHOT.exec(name);
      return match ? [{ name, stamp: match[1] ?? "" }] : [];
    })
    .sort((a, b) => a.stamp.localeCompare(b.stamp));
}

/**
 * Writes a consistent copy of `db`, which has had `schema` migrations, to the folder, then keeps
 * only the last few. `VACUUM INTO` copies what the WAL holds too, which a file copy would miss.
 * Throws when the copy can't be written; the caller must then not migrate.
 */
export function takeSnapshot(
  db: DatabaseSync,
  dataDir: string,
  schema: number,
  at: number = Date.now(),
): string {
  const path = join(
    snapshotsFolder(dataDir),
    `before-schema-${schema}-${stampOf(at)}.db`,
  );
  try {
    mkdirSync(snapshotsFolder(dataDir), { recursive: true });
    db.exec(`VACUUM INTO '${path.replaceAll("'", "''")}'`);
  } catch (error) {
    throw new Error(
      `k-factory couldn't write a Snapshot of its database to ${path}, so it didn't migrate it: ${(error as Error).message}`,
    );
  }
  for (const old of snapshotsIn(dataDir).slice(0, -SNAPSHOTS_KEPT)) {
    rmSync(join(snapshotsFolder(dataDir), old.name), { force: true });
  }
  return path;
}
