const UNITS = [
  ['year', 365 * 24 * 60 * 60 * 1000],
  ['month', 30 * 24 * 60 * 60 * 1000],
  ['day', 24 * 60 * 60 * 1000],
  ['hour', 60 * 60 * 1000],
  ['minute', 60 * 1000],
] as const;

const format = new Intl.RelativeTimeFormat(undefined, {
  style: 'narrow',
  numeric: 'auto',
});

/**
 * How long before `now` the time `time` was, both in milliseconds since 1970,
 * in the largest whole unit, in the user's language: "8d ago" or "8 days ago"
 * in English, depending on the browser, and "now" under a minute.
 */
export function relativeTime(time: number, now: number): string {
  const elapsed = now - time;
  for (const [unit, size] of UNITS) {
    if (elapsed >= size)
      return format.format(-Math.floor(elapsed / size), unit);
  }
  return format.format(0, 'second');
}
