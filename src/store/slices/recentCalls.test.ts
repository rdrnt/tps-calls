import { describe, expect, it } from 'vitest';

import reducer, { setRecentCalls } from './recentCalls';

const call = { id: 'a', date: 1_000, type: 'ASS', name: 'Assault' };

describe('recentCalls', () => {
  it('treats an empty list as ready, not missing', () => {
    expect(reducer(undefined, setRecentCalls({ calls: [] }))).toEqual({
      data: { calls: [] },
      status: 'ready',
    });
  });

  it('drops the last calls when the doc goes missing', () => {
    const ready = reducer(
      undefined,
      setRecentCalls({ calls: [call], updatedAt: 5_000 })
    );
    expect(reducer(ready, setRecentCalls(undefined))).toEqual({
      data: undefined,
      status: 'unavailable',
    });
  });
});
