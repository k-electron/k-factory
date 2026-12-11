import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceFiles, WEB } from "./sources.ts";

/**
 * Ticket 265: iOS Safari zooms the page in when a field under 16 px takes focus. So every field
 * the Owner types into is at least 16 px on a coarse pointer, at any width, and only a fine
 * pointer may make it smaller (design language 1.2, 1.3: input, not width, decides touch). The
 * rule lives in shadcn's Input and Textarea; these scans keep it there and keep fields from undoing
 * it.
 */
const UI = join(WEB, "components", "ui");

/** A font-size class, with the variants before it: `text-xs`, `md:text-sm`, `text-[13px]`. */
const FONT_SIZE =
  /(?<![\w-])((?:[\w-]+:)*)text-(?:xs|sm|code|\[[\d.]+(?:px|rem|em)\])(?![\w-])/g;

/** The font-size classes in `source` that apply to a coarse pointer, so would zoom a phone. */
function smallOnTouch(source: string): string[] {
  return [...source.matchAll(FONT_SIZE)]
    .filter(([, variants = ""]) => {
      const chain = variants.split(":");
      // `file:` is the file button of an `<input type=file>`, which isn't typed into.
      return !chain.includes("pointer-fine") && !chain.includes("file");
    })
    .map(([found]) => found);
}

/** Each `<Input …>` or `<Textarea …>` tag in `source`, braces and arrows inside it included. */
function fieldTags(source: string): string[] {
  const tags: string[] = [];
  for (const start of source.matchAll(/<(?:Input|Textarea)\b/g)) {
    let depth = 0;
    let end = start.index;
    for (; end < source.length; end++) {
      const char = source[end];
      if (char === "{") depth++;
      else if (char === "}") depth--;
      else if (char === ">" && depth === 0) break;
    }
    tags.push(source.slice(start.index, end + 1));
  }
  return tags;
}

describe("a field the Owner types into is at least 16 px on a coarse pointer", () => {
  it("shadcn's Input and Textarea are 16 px unless the pointer is fine", () => {
    const small = ["input.tsx", "textarea.tsx"].flatMap((name) =>
      smallOnTouch(readFileSync(join(UI, name), "utf8")).map(
        (found) => `${name}: ${found}`,
      ),
    );
    expect(small).toEqual([]);
  });

  it("no field in the app makes itself smaller on a coarse pointer", () => {
    const files = sourceFiles(WEB, /\.tsx$/).filter((file) => !file.startsWith(UI));
    const small = files.flatMap((file) =>
      fieldTags(readFileSync(file, "utf8")).flatMap((tag) =>
        smallOnTouch(tag).map((found) => `${relative(WEB, file)}: ${found}`),
      ),
    );
    expect(small).toEqual([]);
  });
});
