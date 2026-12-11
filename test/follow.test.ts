import { describe, expect, it } from "vitest";
import {
  AT_END_SLACK,
  atEnd,
  fadeFrom,
  glideFrom,
  readOut,
  screensAway,
} from "../web/src/follow.ts";

/** A phone's Reading view: 800 px of a 5000 px conversation in view. */
const VIEWPORT = 800;
const HEIGHT = 5000;
const END = HEIGHT - VIEWPORT;
const at = (top: number) => ({ top, height: HEIGHT, viewport: VIEWPORT });

describe("at the end", () => {
  it("is about a line", () => {
    expect(AT_END_SLACK).toBe(24);
  });

  it("counts the Owner at the end on the last pixel, and within a line of it", () => {
    expect(atEnd(at(END))).toBe(true);
    expect(atEnd(at(END - 24))).toBe(true);
  });

  it("stops counting them at the end a pixel past that line", () => {
    expect(atEnd(at(END - 25))).toBe(false);
  });

  it("counts a conversation shorter than the view as at its end", () => {
    expect(atEnd({ top: 0, height: 300, viewport: VIEWPORT })).toBe(true);
  });
});

describe("screens away", () => {
  it("is 0 at the end", () => {
    expect(screensAway(at(END))).toBe(0);
  });

  it("counts how many screens of conversation lie below what is in view", () => {
    expect(screensAway(at(END - 400))).toBe(0.5);
    expect(screensAway(at(END - 2400))).toBe(3);
  });

  it("is 0, not less, where an iPhone bounces past the end", () => {
    expect(screensAway(at(END + 30))).toBe(0);
  });
});

describe("the read-out", () => {
  it("says whether the view follows and how far the end is", () => {
    expect(readOut(at(END - 10))).toEqual({ atEnd: true, screensAway: 10 / VIEWPORT });
    expect(readOut(at(END - 1600))).toEqual({ atEnd: false, screensAway: 2 });
  });
});

describe("a glide", () => {
  it("starts as far below as the conversation moved up", () => {
    expect(glideFrom(0, 120, VIEWPORT)).toBe(120);
  });

  it("retargeted mid-flight starts where the conversation is drawn, plus the new move", () => {
    // A glide of 120 px is 30 px from landing when the next item moves it 80 px more.
    expect(glideFrom(30, 80, VIEWPORT)).toBe(110);
  });

  it("covers at most one screen, so a long arrival never slides in from far below", () => {
    expect(glideFrom(0, 3000, VIEWPORT)).toBe(VIEWPORT);
    expect(glideFrom(700, 300, VIEWPORT)).toBe(VIEWPORT);
  });

  it("that moves nothing doesn't run", () => {
    expect(glideFrom(0, 0, VIEWPORT)).toBe(0);
  });
});

describe("a cross-fade, under reduced motion", () => {
  it("fades in from half-seen for a small move, never from fully seen", () => {
    expect(fadeFrom(1, 40, VIEWPORT)).toBe(0.5);
  });

  it("fades from lower the more of the screen changed", () => {
    expect(fadeFrom(1, 600, VIEWPORT)).toBe(0.25);
    expect(fadeFrom(1, 2000, VIEWPORT)).toBe(0);
  });

  it("retargeted mid-fade carries on from where the fade is, if that is lower", () => {
    expect(fadeFrom(0.3, 40, VIEWPORT)).toBe(0.3);
  });
});
