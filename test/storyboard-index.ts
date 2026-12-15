/**
 * The Storyboard index check (tickets 284 and 293, ADR 0048): `docs/storyboards/README.md`, the
 * Storyboard files beside it and their walks in `e2e/` hold to one another. It is strict: a
 * built Intent has its Storyboard written and walked, and only a future Storyboard, under its
 * own heading in the index, goes unwalked; once it is walked it is built and moves up.
 */
export interface StoryboardSet {
  /** The index, `docs/storyboards/README.md`. */
  index: string;
  /** The Storyboard files in `docs/storyboards/`, the index and the template left out. */
  files: string[];
  /** The file names in `e2e/`; only `storyboard-NN-slug.spec.ts` ones are walks. */
  walks: string[];
}

const STORYBOARD_FILE = /^(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const WALK = /^storyboard-(\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)\.spec\.ts$/;

interface Row {
  intent: number;
  file: string;
  /** A future Storyboard: an Intent not built yet, drawn as designed, with no walk. */
  future: boolean;
}

/** Each table row of the index that links a Storyboard, with the part of the index it is in. */
function rows(index: string): Row[] {
  let future = false;
  const found: Row[] = [];
  for (const line of index.split("\n")) {
    if (line.startsWith("## ")) future = /future/i.test(line);
    const row = line.match(/^\|\s*(\d+)\s*\|.*\[[^\]]*\]\(([^)]+)\)/);
    if (row?.[1] && row[2]) found.push({ intent: Number(row[1]), file: row[2], future });
  }
  return found;
}

const walkOf = (file: string) => `storyboard-${file.replace(/\.md$/, "")}.spec.ts`;

/** Each way the set falls out of step, as a line for the failure; none when it holds. */
export function storyboardMisfits(set: StoryboardSet): string[] {
  const misfits: string[] = [];
  const indexed = rows(set.index);
  for (const row of indexed) {
    const pattern = row.file.match(STORYBOARD_FILE);
    if (Number(pattern?.[1]) !== row.intent)
      misfits.push(
        `Intent ${row.intent}'s row links ${row.file}, not ${String(row.intent).padStart(2, "0")}-<slug>.md`,
      );
    else if (!set.files.includes(row.file))
      misfits.push(
        row.future
          ? `Intent ${row.intent} is a future Storyboard but isn't written: docs/storyboards/${row.file}`
          : `Intent ${row.intent} is built but its Storyboard isn't written: docs/storyboards/${row.file}`,
      );
  }
  const walks = new Set(set.walks.filter((name) => WALK.test(name)));
  for (const file of set.files) {
    const row = indexed.find((each) => each.file === file);
    if (!row) {
      misfits.push(`${file} has no row in the index`);
      continue;
    }
    const walk = walkOf(file);
    if (row.future && walks.has(walk))
      misfits.push(
        `${file} is walked, so it is built: move its row from Future Storyboards to Intents`,
      );
    if (!row.future && !walks.has(walk)) misfits.push(`${file} has no walk: e2e/${walk}`);
  }
  for (const walk of walks) {
    const file = `${walk.match(WALK)?.[1]}.md`;
    if (!set.files.includes(file)) misfits.push(`${walk} walks no Storyboard: ${file}`);
  }
  return misfits;
}
