// A new version that migrates its data and then never answers (ticket 389, ADR 0052): the
// macOS Host run (scripts/ci-macos-host.sh) imports this at the top of src/server/main.ts in a
// commit of its own, to check that `k-factory update` goes back with the code and the data.
// It does nothing outside the Installed instance. Like a real migration it runs once: a
// Snapshot of the schema it found, one new table, the schema moved on by one.

import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadConfig } from "../../../src/server/config.ts";
import { takeSnapshot } from "../../../src/server/snapshots.ts";

if (process.env.K_FACTORY_INSTANCE === "installed") {
  const { dataDir } = loadConfig();
  const db = new DatabaseSync(join(dataDir, "k-factory.db"));
  const done = db
    .prepare("SELECT name FROM sqlite_master WHERE name = 'ci_forced_failure'")
    .get();
  if (!done) {
    const { user_version: schema } = db.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    takeSnapshot(db, dataDir, schema);
    db.exec(
      `CREATE TABLE ci_forced_failure (id INTEGER); PRAGMA user_version = ${schema + 1};`,
    );
  }
  db.close();
  console.error("k-factory: a forced failure for the macOS Host run (ticket 389)");
  process.exit(1);
}
