import { describe, expect, it } from 'vitest';

import { formatDivision } from './division';

describe('formatDivision', () => {
  it('names numbered divisions the way TPS does', () => {
    expect(formatDivision('D53')).toBe('53 Division');
    expect(formatDivision('D11')).toBe('11 Division');
  });

  it('shows other units as sent', () => {
    expect(formatDivision('HP')).toBe('HP');
    expect(formatDivision('TAC8')).toBe('TAC8');
  });

  it('returns undefined for incidents stored without a division', () => {
    expect(formatDivision(undefined)).toBeUndefined();
    expect(formatDivision(' ')).toBeUndefined();
  });
});
