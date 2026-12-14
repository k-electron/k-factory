import { describe, expect, it } from "vitest";
import { sourceFiles, WEB } from "./sources.ts";
import { avoidedWords, prose } from "./ui-words.ts";

/**
 * Ticket 184: the UI speaks the glossary. No "restart" (Carry on), no "terminal" for a Session
 * (the Session, or the Terminal view), no "ended" (Exited, Stopped or Closed), no "Mac" (the
 * Host), in any words the web app shows.
 */
const files = sourceFiles(WEB, /\.tsx?$/).filter((file) => !/\.test\.tsx?$/.test(file));

describe("the UI's words follow the glossary", () => {
  it("finds the avoided words in the web app's prose", () => {
    expect(avoidedWords(files)).toEqual([]);
  });

  it("reads JSX text and strings of two or more words, not class names or route names", () => {
    const words = prose(
      [
        'const view = "terminal";',
        'const a = <p className="flex gap-2 terminal">Its terminal still works</p>;',
        // A template literal, built so this file holds no placeholder in a plain string.
        ["const b = `Exited on signal $", "{signal}`;"].join(""),
        'const c = cn("terminal x", "y z");',
        'import { x } from "./a b";',
      ].join("\n"),
    ).map(({ text }) => text);
    expect(words).toEqual(["Its terminal still works", "Exited on signal …"]);
  });
});
