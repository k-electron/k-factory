import { describe, expect, it } from "vitest";
import { FILLER_CHAR, sessionEdit } from "../web/src/smartTypingEdit.ts";

const FILLER = FILLER_CHAR.repeat(3);

describe("sessionEdit", () => {
  it("sends only the new text when letters are typed at the end", () => {
    expect(sessionEdit(`${FILLER}hel`, `${FILLER}hello`)).toEqual({
      backspaces: 0,
      text: "lo",
      fillerLeft: false,
    });
  });

  it("deletes back to the first difference and retypes, as an autocorrect replaces a word", () => {
    expect(sessionEdit(`${FILLER}fix teh`, `${FILLER}fix the `)).toEqual({
      backspaces: 2,
      text: "he ",
      fillerLeft: false,
    });
  });

  it("counts an emoji as one character, as the program does", () => {
    expect(sessionEdit(`${FILLER}ok 👍`, `${FILLER}ok `).backspaces).toBe(1);
  });

  it("sends a Backspace for each filler character deleted, so a held ⌫ keeps deleting", () => {
    expect(sessionEdit(FILLER, FILLER_CHAR)).toEqual({
      backspaces: 2,
      text: "",
      fillerLeft: false,
    });
  });

  it("never sends the filler, and says when a change left some after the first difference", () => {
    expect(
      sessionEdit(`${FILLER}a`, `${FILLER_CHAR}x${FILLER_CHAR}${FILLER_CHAR}a`),
    ).toEqual({
      backspaces: 3,
      text: "xa",
      fillerLeft: true,
    });
  });

  it("turns the keyboard's curly quotes, dashes, ellipsis and no-break space into ASCII", () => {
    expect(
      sessionEdit("", "it\u2019s \u201cok\u201d \u2014 yes\u2013no\u2026\u00a0"),
    ).toEqual({
      backspaces: 0,
      text: 'it\'s "ok" -- yes-no... ',
      fillerLeft: false,
    });
  });

  it("sends nothing when the keyboard only curls a quote the program already has", () => {
    expect(sessionEdit("it's", "it\u2019s")).toEqual({
      backspaces: 0,
      text: "",
      fillerLeft: false,
    });
  });
});
