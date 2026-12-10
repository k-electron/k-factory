import { describe, expect, it } from "vitest";
import { lineStartedAfter } from "../web/src/typedLine.ts";

/**
 * Ticket 144: whether the Owner has typed into the terminal since its last Enter, so the Reading
 * view can say that line will join the next message sent from the Compose field.
 */
describe("lineStartedAfter", () => {
  it("starts a line when text is typed", () => {
    expect(lineStartedAfter(false, "h")).toBe(true);
    expect(lineStartedAfter(false, "hello")).toBe(true);
  });

  it("ends it at Enter, and a key after Enter starts the next", () => {
    expect(lineStartedAfter(true, "\r")).toBe(false);
    expect(lineStartedAfter(false, "sent\r")).toBe(false);
    expect(lineStartedAfter(false, "sent\rnext")).toBe(true);
  });

  it("ends it at Ctrl+C, which empties Claude Code's input", () => {
    expect(lineStartedAfter(true, "\x03")).toBe(false);
  });

  it("counts a new line in the input (Shift+Enter) as typing", () => {
    expect(lineStartedAfter(false, "\n")).toBe(true);
  });

  it("counts a paste as typing, line breaks and all", () => {
    expect(lineStartedAfter(false, "\x1b[200~one\rtwo\r\x1b[201~")).toBe(true);
  });

  it("leaves it as it was for keys that type nothing: arrows and Escape", () => {
    expect(lineStartedAfter(false, "\x1b[A")).toBe(false);
    expect(lineStartedAfter(true, "\x1b[D")).toBe(true);
    expect(lineStartedAfter(false, "\x1b")).toBe(false);
    expect(lineStartedAfter(false, "\x1bOB")).toBe(false);
  });

  it("leaves it as it was for scrolling the terminal (mouse reports)", () => {
    expect(lineStartedAfter(false, "\x1b[<64;10;5M")).toBe(false);
    expect(lineStartedAfter(true, "\x1b[<65;10;5M")).toBe(true);
  });
});
