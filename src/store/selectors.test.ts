import { describe, expect, it } from 'vitest';

import type { AppState } from '.';
import type { LocalIncident } from '../types';
import { selectFilteredIncidents } from './selectors';

const incident = (id: string, latitude: number, longitude: number) =>
  ({
    id,
    name: id,
    location: '',
    coordinates: { latitude, longitude },
  }) as LocalIncident;

const state = (list: LocalIncident[], distance?: number, search?: string) =>
  ({
    incidents: { list, filter: { distance, search } },
    user: {
      location: { coordinates: { latitude: 43.6532, longitude: -79.3832 } },
    },
  }) as unknown as AppState;

describe('distance filter', () => {
  it('keeps incidents within the distance and drops malformed coordinates', () => {
    const list = [
      incident('near', 43.6577, -79.3832), // ~0.5 km north
      incident('far', 43.7532, -79.3832), // ~11 km north
      incident('broken', Number.NaN, -79.3832),
    ];

    expect(selectFilteredIncidents(state(list, 1)).map(i => i.id)).toEqual([
      'near',
    ]);
    expect(selectFilteredIncidents(state(list, 20)).map(i => i.id)).toEqual([
      'near',
      'far',
    ]);
    expect(selectFilteredIncidents(state(list)).length).toBe(3);
  });
});

const named = (id: string, name: string, location: string) =>
  ({
    id,
    name,
    location,
    coordinates: { latitude: 43.65, longitude: -79.38 },
  }) as LocalIncident;

describe('search', () => {
  // Newest first, as the live list arrives from Firestore.
  const list = [
    named('1', 'Assault Just Occurred', 'Weston Rd - Charlton St'),
    named('2', 'Dispute', 'Dundas St E - Jones Ave'),
    named('3', 'Arrest', 'Bay St - York St'),
    named('4', 'Person With A Gun', 'Yonge St - Park Rd'),
    named('5', 'Arrest', 'Gerrard St E - College St'),
  ];
  const ids = (search: string) =>
    selectFilteredIncidents(state(list, undefined, search)).map(i => i.id);

  it('keeps matches in newest-first order and leaves out loose matches', () => {
    expect(ids('arrest')).toEqual(['3', '5']);
    expect(ids('yonge')).toEqual(['4']);
  });

  it('still matches typos', () => {
    expect(ids('assult')).toEqual(['1']);
    expect(ids('yong')).toEqual(['4']);
  });

  it("doesn't filter on a single letter", () => {
    expect(ids('a')).toEqual(['1', '2', '3', '4', '5']);
  });
});
