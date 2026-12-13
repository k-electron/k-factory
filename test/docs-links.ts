import { readFileSync } from "node:fs";
import { posix } from "node:path";

/** One broken link, anchor or image in a docs page, as "file:line rule: what — fix". */
export type DocsProblem = string;

const IMAGE = /\.(?:png|jpe?g|gif|svg|webp|avif)$/i;

/** A target with a scheme (`https:`, `mailto:`) or protocol-relative: never fetched. */
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/** GitHub's links to a source line (`#L12`, `#L12-L20`), which no heading makes. */
const LINE_ANCHOR = /^L\d+(?:-L\d+)?$/;

/** The pages a reader opens, as repo paths: the README, the user guide and the top-level docs. */
export const isDocsPage = (path: string): boolean =>
  path === "README.md" ||
  /^docs\/guide\/.+\.md$/.test(path) ||
  /^docs\/[^/]+\.md$/.test(path);

/**
 * Every image `pages` (repo paths, read from `root`) show or link, as repo paths: Markdown
 * images, `<img src>` and `<source srcset>`. A path written only as prose or code isn't shown.
 */
export function imagesShown(root: string, pages: readonly string[]): Set<string> {
  return new Set(
    pages.flatMap((page) =>
      targets(readFileSync(posix.join(root, page), "utf8")).flatMap(({ target }) => {
        const path = decode(target.split("#", 1)[0]?.split("?")[0] ?? "");
        const resolved = IMAGE.test(path) ? resolve(page, path) : undefined;
        return resolved === undefined ? [] : [resolved];
      }),
    ),
  );
}

/**
 * Each relative link, `#anchor` and image in `pages` (repo paths) that doesn't resolve
 * against `tracked`, the repo's tracked files, read from `root`.
 */
export function brokenDocLinks(
  root: string,
  tracked: readonly string[],
  pages: readonly string[],
): DocsProblem[] {
  const files = new Set(tracked);
  const folders = new Set(tracked.flatMap(ancestors));
  const anchorsOf = memo((page: string) =>
    anchors(readFileSync(posix.join(root, page), "utf8")),
  );

  return pages.flatMap((page) =>
    targets(readFileSync(posix.join(root, page), "utf8")).flatMap(({ line, target }) => {
      const at = `${page}:${line}`;
      const [pathPart = "", anchor] = target.split("#", 2);
      const path = decode(pathPart.split("?")[0] ?? "");
      const resolved = path === "" ? page : resolve(page, path);
      const image = IMAGE.test(path);

      if (resolved === undefined || !(files.has(resolved) || folders.has(resolved))) {
        return image
          ? [
              `${at} missing image: ${target} — add the image to the repo (git add) or fix the path`,
            ]
          : [
              `${at} broken link: ${target} — no tracked file is there; fix the path or the name`,
            ];
      }
      if (
        anchor === undefined ||
        LINE_ANCHOR.test(anchor) ||
        !files.has(resolved) ||
        !resolved.endsWith(".md")
      ) {
        return [];
      }
      if (anchorsOf(resolved).has(decode(anchor).toLowerCase())) return [];
      const where = path === "" ? "this page" : resolved;
      return [
        `${at} missing anchor: ${target} — no heading in ${where} slugs to it; link a heading's slug (lowercase, spaces to hyphens, punctuation dropped)`,
      ];
    }),
  );
}

/** `path`'s folders, outermost first: `docs/adr/x.md` gives `docs`, `docs/adr`. */
function ancestors(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

/** `target` from `page` as a repo path, or undefined when it climbs out of the repo. */
function resolve(page: string, target: string): string | undefined {
  const joined = target.startsWith("/")
    ? posix.normalize(target.slice(1))
    : posix.join(posix.dirname(page), target);
  const path = joined.replace(/\/+$/, "");
  return path === ".." || path.startsWith("../") ? undefined : path === "." ? "" : path;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function memo<T>(make: (key: string) => T): (key: string) => T {
  const made = new Map<string, T>();
  return (key) => {
    if (!made.has(key)) made.set(key, make(key));
    return made.get(key) as T;
  };
}

/**
 * Each line of `markdown` outside fenced code, numbered from 1: as written (`raw`) and with
 * its code spans blanked (`text`), so a link shown as code isn't followed.
 */
function prose(markdown: string): { line: number; raw: string; text: string }[] {
  let fence: string | undefined;
  return markdown.split("\n").flatMap((raw, index) => {
    const opener = /^\s{0,3}(`{3,}|~{3,})/.exec(raw)?.[1];
    if (fence !== undefined) {
      if (
        opener !== undefined &&
        opener[0] === fence[0] &&
        opener.length >= fence.length
      ) {
        fence = undefined;
      }
      return [];
    }
    if (opener !== undefined) {
      fence = opener;
      return [];
    }
    return [{ line: index + 1, raw, text: raw.replace(CODE_SPAN, "") }];
  });
}

const CODE_SPAN = /(`+)([\s\S]*?)\1/g;

/** Every relative link or image target in `markdown`, by line; external ones left out. */
function targets(markdown: string): { line: number; target: string }[] {
  return prose(markdown).flatMap(({ line, text }) => {
    const found = [
      ...[...text.matchAll(/\]\(\s*(<[^>]*>|[^)\s]+)/g)].map((match) => match[1] ?? ""),
      ...[...text.matchAll(/^\s{0,3}\[[^\]]+\]:\s*(\S+)/g)].map(
        (match) => match[1] ?? "",
      ),
      ...[...text.matchAll(/\b(?:href|src)\s*=\s*["']([^"']*)["']/gi)].map(
        (match) => match[1] ?? "",
      ),
      ...[...text.matchAll(/\bsrcset\s*=\s*["']([^"']*)["']/gi)].flatMap((match) =>
        (match[1] ?? "")
          .split(",")
          .map((candidate) => candidate.trim().split(/\s+/)[0] ?? ""),
      ),
    ];
    return found
      .map((target) => target.replace(/^<|>$/g, ""))
      .filter((target) => target !== "" && !EXTERNAL.test(target))
      .map((target) => ({ line, target }));
  });
}

/** The anchors GitHub gives `markdown`: each heading's slug, and each HTML `id` or `name`. */
function anchors(markdown: string): Set<string> {
  const seen = new Map<string, number>();
  const found = new Set<string>();
  for (const { raw, text } of prose(markdown)) {
    for (const match of text.matchAll(/\b(?:id|name)\s*=\s*["']([^"']+)["']/gi)) {
      found.add((match[1] ?? "").toLowerCase());
    }
    const heading = /^\s{0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(raw)?.[1];
    if (heading === undefined) continue;
    const slug = slugOf(heading);
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    found.add(count === 0 ? slug : `${slug}-${count}`);
  }
  return found;
}

/** The slug GitHub makes from a heading's Markdown (as github-slugger does on its text). */
function slugOf(heading: string): string {
  const text = heading
    .replace(CODE_SPAN, "$2")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/(\*{1,2})(\S(?:.*?\S)?)\1/g, "$2")
    .replace(/(?<!\w)(_{1,2})(\S(?:.*?\S)?)\1(?!\w)/g, "$2");
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}
