import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import neighbourhoodCrimeReducer, {
  fetchNeighbourhoodCrime,
} from './neighbourhoodCrime';

const { getNeighbourhoodCrime, getNeighbourhoodCalls } = vi.hoisted(() => ({
  getNeighbourhoodCrime: vi.fn(),
  getNeighbourhoodCalls: vi.fn(),
}));
vi.mock('../../helpers/firebase/neighbourhoodCrime', () => ({
  getNeighbourhoodCrime,
  getNeighbourhoodCalls,
}));

const data = {
  year: 2025,
  city: { population: 100, counts: {} },
  neighbourhoods: {},
};
const calls = {
  last12: { from: '2025-12', to: '2026-11' },
  prior12: { from: '2024-12', to: '2025-11' },
  ytd: { year: 2026, through: '2026-12-01' },
  groups: {},
  city: {},
  neighbourhoods: {},
};
const setup = () =>
  configureStore({
    reducer: { neighbourhoodCrime: neighbourhoodCrimeReducer },
  });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  getNeighbourhoodCrime.mockReset().mockResolvedValue(data);
  getNeighbourhoodCalls.mockReset().mockResolvedValue(calls);
});

describe('fetchNeighbourhoodCrime', () => {
  it('fetches both docs once while loading and once loaded', async () => {
    const store = setup();

    const first = store.dispatch(fetchNeighbourhoodCrime());
    await store.dispatch(fetchNeighbourhoodCrime());
    await first;
    await store.dispatch(fetchNeighbourhoodCrime());

    expect(getNeighbourhoodCrime).toHaveBeenCalledTimes(1);
    expect(getNeighbourhoodCalls).toHaveBeenCalledTimes(1);
    expect(store.getState().neighbourhoodCrime).toEqual({
      data,
      calls,
      loading: false,
    });
  });

  it('keeps the crime stats when the calls doc is missing', async () => {
    getNeighbourhoodCalls.mockResolvedValue(undefined);
    const store = setup();

    await store.dispatch(fetchNeighbourhoodCrime());
    expect(store.getState().neighbourhoodCrime).toEqual({
      data,
      loading: false,
    });
  });

  it('keeps the call totals when the crime doc fails', async () => {
    getNeighbourhoodCrime.mockRejectedValue(new Error('offline'));
    const store = setup();

    await store.dispatch(fetchNeighbourhoodCrime());
    expect(store.getState().neighbourhoodCrime).toEqual({
      calls,
      loading: false,
    });
  });

  it('retries only the doc that failed on a later dispatch', async () => {
    getNeighbourhoodCrime
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(data);
    const store = setup();

    await store.dispatch(fetchNeighbourhoodCrime());
    await store.dispatch(fetchNeighbourhoodCrime());

    expect(getNeighbourhoodCrime).toHaveBeenCalledTimes(2);
    expect(getNeighbourhoodCalls).toHaveBeenCalledTimes(1);
    expect(store.getState().neighbourhoodCrime.data).toEqual(data);
  });
});
