import { Timestamp } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('.', () => ({ firestore: {} }));
vi.mock('firebase/firestore', async importOriginal => ({
  ...(await importOriginal<typeof import('firebase/firestore')>()),
  doc: vi.fn(),
  getDoc: vi.fn(),
}));

import { getDoc } from 'firebase/firestore';
import {
  getNeighbourhoodCalls,
  getNeighbourhoodCrime,
} from './neighbourhoodCrime';

describe('getNeighbourhoodCrime', () => {
  it('drops the non-serializable updatedAt', async () => {
    const data = {
      year: 2025,
      city: { population: 100, counts: { assault: 1 } },
      neighbourhoods: {},
    };
    vi.mocked(getDoc).mockResolvedValue({
      exists: () => true,
      data: () => ({ ...data, updatedAt: Timestamp.now() }),
    } as never);

    expect(await getNeighbourhoodCrime()).toEqual(data);
  });

  it('returns undefined when the stats have not been written', async () => {
    vi.mocked(getDoc).mockResolvedValue({ exists: () => false } as never);

    expect(await getNeighbourhoodCrime()).toBeUndefined();
  });
});

describe('getNeighbourhoodCalls', () => {
  it('drops the non-serializable updatedAt', async () => {
    const data = {
      last12: { from: '2025-12', to: '2026-11' },
      prior12: { from: '2024-12', to: '2025-11' },
      ytd: { year: 2026, through: '2026-12-01' },
      groups: {},
      city: {},
      neighbourhoods: {},
    };
    vi.mocked(getDoc).mockResolvedValue({
      exists: () => true,
      data: () => ({ ...data, updatedAt: Timestamp.now() }),
    } as never);

    expect(await getNeighbourhoodCalls()).toEqual(data);
  });

  it('returns undefined when the totals have not been written', async () => {
    vi.mocked(getDoc).mockResolvedValue({ exists: () => false } as never);

    expect(await getNeighbourhoodCalls()).toBeUndefined();
  });
});
