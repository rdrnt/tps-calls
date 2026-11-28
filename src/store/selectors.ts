import { createSelector } from '@reduxjs/toolkit';
import { haversineDistance, type Coordinates } from '@rdrnt/tps-calls-shared';
import Fuse, { type IFuseOptions } from 'fuse.js';
import type { AppState } from '.';
import type { LocalIncident } from '../types';
import { useSelector } from 'react-redux';

/**
 * Unified client-side filtering selector.
 *
 * Applies ALL non-Firestore filters on top of whatever `state.incidents.list`
 * contains (which may already be date-range-narrowed by the thunk).
 *
 * Filter order: distance → search.  Both reduce the list; order of
 * intersection doesn't matter, but distance is cheaper so it runs first
 * to shrink the set before Fuse.js indexes it.
 */
// Strict enough that typos still match ("assult", "yong") but unrelated incidents don't,
// which is what lets results stay in time order.
const SEARCH_OPTIONS: IFuseOptions<LocalIncident> = {
  keys: ['name', 'location'],
  threshold: 0.3,
  ignoreLocation: true,
  minMatchCharLength: 2,
};
// A single letter matches almost everything, so it doesn't filter.
export const MIN_SEARCH_LENGTH = 2;

// haversineDistance throws on a malformed coordinate; treat that incident as out of range.
const distanceKmOrInfinity = (a: Coordinates, b: Coordinates) => {
  try {
    return haversineDistance(a, b);
  } catch {
    return Infinity;
  }
};

export const selectFilteredIncidents = createSelector(
  (state: AppState) => state.incidents.list,
  (state: AppState) => state.incidents.filter.distance,
  (state: AppState) => state.incidents.filter.search,
  (state: AppState) => state.user.location.coordinates,
  (list, distanceKm, search, userCoords) => {
    let filtered: LocalIncident[] = list;

    // Distance filter (requires user location)
    if (distanceKm && userCoords) {
      filtered = filtered.filter(
        incident =>
          distanceKmOrInfinity(userCoords, incident.coordinates) <= distanceKm
      );
    }

    // Fuzzy text search
    if (search && search.trim().length >= MIN_SEARCH_LENGTH) {
      const matches = new Set(
        new Fuse(filtered, SEARCH_OPTIONS).search(search).map(r => r.item)
      );
      // Keep the feed's newest-first order rather than Fuse's relevance order.
      filtered = filtered.filter(incident => matches.has(incident));
    }

    return filtered;
  }
);

export const useReduxIncidents = () => {
  return useSelector(selectFilteredIncidents);
};
