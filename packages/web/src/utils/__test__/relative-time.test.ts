import { relativeTime } from '../relative-time';

const format = new Intl.RelativeTimeFormat(undefined, {
  style: 'narrow',
  numeric: 'auto',
});
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 17, 12);

describe('relativeTime', () => {
  it('countsInTheLargestWholeUnit', () => {
    expect(relativeTime(NOW - 8 * DAY - 5000, NOW)).toBe(
      format.format(-8, 'day'),
    );
    expect(relativeTime(NOW - 90 * 60 * 1000, NOW)).toBe(
      format.format(-1, 'hour'),
    );
  });

  it('saysNow_underAMinute', () => {
    expect(relativeTime(NOW - 30_000, NOW)).toBe(format.format(0, 'second'));
  });
});
