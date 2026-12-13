/** How long ago `at` was, in a status line's own words (#88, #8). */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function ago(at: number, now: number): string {
  const age = now - at;
  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < 2 * DAY) return `${Math.floor(age / HOUR)} h ago`;
  return `${Math.floor(age / DAY)} days ago`;
}

const DATE_AND_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const DATE_YEAR_AND_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * When `at` was, as a row of a History says it (issue 380, design language 4, Time): relative
 * within a day ("3 min ago"), then the date and time ("12 Dec, 09:30"), with the year only when
 * it isn't this year's, as the Version card's day.
 */
export function timeWords(at: number, now: number): string {
  if (now - at < DAY) return ago(at, now);
  const thisYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return (thisYear ? DATE_AND_TIME : DATE_YEAR_AND_TIME).format(at);
}
