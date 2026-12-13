import { readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 478 (#183, design language 3.2): every notice has one anatomy, an icon, a title, then
 * its words and actions; and it is polite unless work failed. An Alert is `role="status"` by
 * default, and only a danger Alert, for failing work, says `role="alert"`.
 */

const VENDORED = join(WEB, "components", "ui");
/** The Design page shows the Alert's variants as specimens, so its files keep their own. */
const isDesignPage = (file: string) => basename(file).startsWith("Design");
const own = () =>
  sourceFiles(WEB, /\.tsx$/).filter(
    (file) => !file.startsWith(VENDORED) && !isDesignPage(file),
  );

/** Each `<tag …>…</tag>` block in the web's own components, with where it is. */
function blocks(tag: string): { where: string; open: string; body: string }[] {
  const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "g");
  return own().flatMap((file) => {
    const source = readFileSync(file, "utf8");
    return [...source.matchAll(pattern)].map((match) => ({
      where: relative(WEB, file),
      open: /^<[^>]*>/.exec(match[0])?.[0] ?? "",
      body: drawnBy(match[1] ?? "", source),
    }));
  });
}

/**
 * A body that only renders one component of the same file, such as `<HostWords … />`, is that
 * component's own body.
 */
function drawnBy(body: string, source: string): string {
  const only = /^\s*\{\([^)]*\)\s*=>\s*<(\w+)\b[^<>]*\/>\s*\}\s*$/.exec(body)?.[1];
  if (!only) return body;
  const at = source.indexOf(`function ${only}(`);
  return at < 0 ? body : source.slice(at);
}

describe("an Alert is polite unless work failed", () => {
  it("the Alert says role=status unless told otherwise", () => {
    const alert = readFileSync(join(VENDORED, "alert.tsx"), "utf8");
    expect(alert).toMatch(/role="status"/);
    expect(alert).not.toMatch(/role="alert"/);
  });

  it("role=alert only on a danger Alert", () => {
    const off = blocks("Alert")
      .filter(
        ({ open }) => /role="alert"/.test(open) && !/variant="destructive"/.test(open),
      )
      .map(({ where, open }) => `${where}: ${open}`);
    expect(off).toEqual([]);
  });
});

/** An icon before the title: a self-closing component, such as `<ServerOff />`. */
const ICON_THEN_TITLE = /<(?!Alert)[A-Z]\w*\b[^<>]*\/>[\s\S]*?<AlertTitle\b/;

describe("every notice has an icon and a title", () => {
  it("every Alert outside the Design page has an icon, then a title", () => {
    const off = blocks("Alert")
      // A page notice's anatomy is its callers', checked below.
      .filter(({ body }) => !/\{children\(/.test(body))
      .filter(({ body }) => !ICON_THEN_TITLE.test(body))
      .map(({ where, open }) => `${where}: ${open}`);
    expect(off).toEqual([]);
  });

  it("every page notice has an icon, then a title", () => {
    const off = blocks("PageNotice")
      .filter(({ body }) => !ICON_THEN_TITLE.test(body))
      .map(({ where, open }) => `${where}: ${open.slice(0, 60)}`);
    expect(off).toEqual([]);
  });
});
