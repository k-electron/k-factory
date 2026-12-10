import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/** The web app's source, which the source scans read. */
export const WEB = join(import.meta.dirname, "..", "web", "src");

/** Every file under `dir` whose name matches `kinds`. */
export function sourceFiles(dir: string, kinds: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path, kinds);
    return kinds.test(entry.name) ? [path] : [];
  });
}

/** Each line of `files` that matches `pattern`, as "file:line" relative to the web's source. */
export function offenders(pattern: RegExp, files: string[]): string[] {
  return files.flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        pattern.test(line) ? [`${relative(WEB, file)}:${index + 1}`] : [],
      ),
  );
}
