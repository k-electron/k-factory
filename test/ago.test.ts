import { describe, expect, it } from "vitest";
import { timeWords } from "../web/src/ago.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Issue 380 (design language 4, Time): relative within a day, then the date and time. */
describe("a time in the History's words", () => {
  // Local times, so the words don't depend on the runner's time zone.
  const now = new Date(2026, 11, 13, 9, 30).getTime();

  it("is relative within a day", () => {
    expect(timeWords(now - 20_000, now)).toBe("just now");
    expect(timeWords(now - 3 * MINUTE, now)).toBe("3 min ago");
    expect(timeWords(now - 5 * HOUR, now)).toBe("5 h ago");
    expect(timeWords(now - 23 * HOUR - 59 * MINUTE, now)).toBe("23 h ago");
  });

  it("is the date and time from a day on, with the year only when it isn't this year's", () => {
    expect(timeWords(new Date(2026, 11, 12, 9, 30).getTime(), now)).toBe("12 Dec, 09:30");
    expect(timeWords(new Date(2026, 10, 3, 14, 5).getTime(), now)).toBe("3 Nov, 14:05");
    expect(timeWords(new Date(2025, 11, 31, 23, 59).getTime(), now)).toBe(
      "31 Dec 2025, 23:59",
    );
  });
});
