/**
 * Snapshots of the database, kept in the data folder's `backups/` (ADR 0052). The Store takes
 * one before any pending migration runs, so a migration gone wrong, or an Update that has to go
 * back, has the database as it was. The updater puts one back when an Update's restart doesn't
 * answer, keeping the database it replaces aside there. Only the last few of each are kept, and
 * they live inside the data folder, so `uninstall --purge` removes them (PRINCIPLES.md 10).
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** How many Snapshots stay, and how many databases kept aside; the oldest goes first. */
const SNAPSHOTS_KEPT = 3;

const FOLDER = "backups";
const DATABASE = "k-factory.db";
/** The database's own file and the two SQLite keeps beside it in WAL mode. */
const DATABASE_FILES = ["", "-wal", "-shm"];
const STAMP = "(\\d{4}-\\d\\d-\\d\\dT[\\d-]+Z)";
const SNAPSHOT = new RegExp(`^before-schema-(\\d+)-${STAMP}\\.db$`);
/** A database put aside when a Snapshot went back in its place, with its WAL files. */
const ASIDE = new RegExp(`^failed-${STAMP}\\.db(?:-wal|-shm)?$`);

/** The folder the Snapshots are in. */
function snapshotsFolder(dataDir: string): string {
  return join(dataDir, FOLDER);
}

/** A time as it reads in a file name: ISO 8601 with `-` for `:` and `.`, so names sort by it. */
function stampOf(at: number): string {
  return new Date(at).toISOString().replace(/[:.]/g, "-");
}

/** A Snapshot in the folder: its file name, the schema it was taken at, and its stamp. */
interface Snapshot {
  name: string;
  schema: number;
  stamp: string;
}

/** The files in the folder; none when it doesn't exist. */
function namesIn(dataDir: string): string[] {
  try {
    return readdirSync(snapshotsFolder(dataDir));
  } catch {
    return [];
  }
}

/** The Snapshots in the folder, oldest first. Other files are not Snapshots. */
function snapshotsIn(dataDir: string): Snapshot[] {
  return namesIn(dataDir)
    .flatMap((name) => {
      const match = SNAPSHOT.exec(name);
      return match ? [{ name, schema: Number(match[1]), stamp: match[2] ?? "" }] : [];
    })
    .sort((a, b) => a.stamp.localeCompare(b.stamp));
}

/**
 * Writes a consistent copy of `db`, which has had `schema` migrations, to the folder, then keeps
 * only the last few. `VACUUM INTO` copies what the WAL holds too, which a file copy would miss.
 * The copy gets its Snapshot name only once it is whole, so a write cut short (a full disk) is
 * never taken for one. Throws when the copy can't be written; the caller must then not migrate.
 */
export function takeSnapshot(db: DatabaseSync, dataDir: string, schema: number): void {
  const folder = snapshotsFolder(dataDir);
  const path = join(folder, `before-schema-${schema}-${stampOf(Date.now())}.db`);
  const partial = `${path}.partial`;
  try {
    mkdirSync(folder, { recursive: true });
    db.exec(`VACUUM INTO '${partial.replaceAll("'", "''")}'`);
    renameSync(partial, path);
  } catch (error) {
    try {
      rmSync(partial, { force: true });
    } catch {
      // Nothing was written where nothing could be.
    }
    throw new Error(
      `k-factory couldn't write a Snapshot of its database to ${path}, so it didn't migrate it: ${(error as Error).message}`,
    );
  }
  for (const old of snapshotsIn(dataDir).slice(0, -SNAPSHOTS_KEPT)) {
    rmSync(join(folder, old.name), { force: true });
  }
}

/** The newest Snapshot taken at `schema` no earlier than `since`, or null when there is none. */
export function newestSnapshot(
  dataDir: string,
  schema: number,
  since: number,
): string | null {
  const from = stampOf(since);
  const found = snapshotsIn(dataDir)
    .filter((snapshot) => snapshot.schema === schema && snapshot.stamp >= from)
    .at(-1);
  return found ? join(snapshotsFolder(dataDir), found.name) : null;
}

/**
 * Puts `snapshot` back as the database. Call it with nothing holding the database open. The
 * database it replaces, with its WAL files, moves to the folder as a `failed-` copy, so what the
 * newer version wrote stays on disk; the last few of those are kept. The Snapshot is copied in
 * first under another name, so a copy cut short leaves the database where it was.
 */
export function putBack(dataDir: string, snapshot: string): void {
  const folder = snapshotsFolder(dataDir);
  const database = join(dataDir, DATABASE);
  const incoming = `${database}.incoming`;
  copyFileSync(snapshot, incoming);
  const stamp = stampOf(Date.now());
  mkdirSync(folder, { recursive: true });
  for (const end of DATABASE_FILES) {
    if (existsSync(database + end))
      renameSync(database + end, join(folder, `failed-${stamp}.db${end}`));
  }
  renameSync(incoming, database);
  const asides = namesIn(dataDir).flatMap((name) => {
    const match = ASIDE.exec(name);
    return match ? [{ name, stamp: match[1] ?? "" }] : [];
  });
  const stamps = [...new Set(asides.map((aside) => aside.stamp))].sort();
  const dropped = new Set(stamps.slice(0, -SNAPSHOTS_KEPT));
  for (const aside of asides) {
    if (dropped.has(aside.stamp)) rmSync(join(folder, aside.name), { force: true });
  }
}

/** How many migrations the data folder's database has had: 0 when it has none yet. */
export function schemaOf(dataDir: string): number {
  const database = join(dataDir, DATABASE);
  if (!existsSync(database)) return 0;
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    return (db.prepare("PRAGMA user_version").get() as { user_version: number })
      .user_version;
  } finally {
    db.close();
  }
}
