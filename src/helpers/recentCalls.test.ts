import { describe, expect, it } from 'vitest';

import {
  formatHourRange,
  formatTimeAgo,
  parseRecentCalls,
} from './recentCalls';

const call = { id: 'a', date: 1_000, type: 'ASS', name: 'Assault' };
const updatedAt = { toMillis: () => 5_000 };

describe('parseRecentCalls', () => {
  it('keeps only the panel fields and turns updatedAt into ms', () => {
    expect(
      parseRecentCalls({ updatedAt, calls: [{ ...call, extra: true }] })
    ).toEqual({ calls: [call], updatedAt: 5_000 });
  });

  it('drops malformed calls instead of breaking the stats', () => {
    expect(
      parseRecentCalls({
        calls: [
          call,
          null,
          { ...call, name: undefined },
          { ...call, date: '2026-12-03' },
          { ...call, date: Number.NaN },
        ],
      })
    ).toEqual({ calls: [call] });
  });

  it('treats a doc without a list as missing', () => {
    expect(parseRecentCalls(undefined)).toBeUndefined();
    expect(parseRecentCalls({ calls: 'nope' })).toBeUndefined();
    expect(parseRecentCalls({ calls: [] })).toEqual({ calls: [] });
  });
});

describe('formatHourRange', () => {
  const at = (hour: number) => new Date(2026, 11, 3, hour).getTime();

  it('shares the period within the same half of the day', () => {
    expect(formatHourRange(at(20))).toBe('8–9 PM');
    expect(formatHourRange(at(9))).toBe('9–10 AM');
  });

  it('names both periods across noon and midnight', () => {
    expect(formatHourRange(at(11))).toBe('11 AM–12 PM');
    expect(formatHourRange(at(23))).toBe('11 PM–12 AM');
  });
});

describe('formatTimeAgo', () => {
  it('rounds down and says just now under a minute', () => {
    expect(formatTimeAgo(0, 59_000)).toBe('just now');
    expect(formatTimeAgo(0, 12 * 60_000 + 59_000)).toBe('12 min ago');
    expect(formatTimeAgo(60_000, 0)).toBe('just now');
  });

  it('switches to whole hours from 60 minutes', () => {
    expect(formatTimeAgo(0, 59 * 60_000)).toBe('59 min ago');
    expect(formatTimeAgo(0, 60 * 60_000)).toBe('1 hr ago');
    expect(formatTimeAgo(0, 179 * 60_000)).toBe('2 hr ago');
  });
});
