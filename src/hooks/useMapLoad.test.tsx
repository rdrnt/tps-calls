import * as Sentry from '@sentry/react';
import { act, renderHook } from '@testing-library/react';
import type { ErrorEvent } from 'react-map-gl/mapbox';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import useMapLoad, { MAP_LOAD_TIMEOUT_MS } from './useMapLoad';

vi.mock('@sentry/react', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

const mapError = (error: Error, sourceId?: string) =>
  ({ type: 'error', target: {}, error, sourceId }) as unknown as ErrorEvent;

const setup = (incidentsReady = false) =>
  renderHook(props => useMapLoad(props), {
    initialProps: { enabled: true, incidentsReady },
  });

let visibility: DocumentVisibilityState = 'visible';
const setVisibility = (state: DocumentVisibilityState) => {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'visibilityState');
});

describe('useMapLoad', () => {
  it('leaves a normal load alone', () => {
    const { result, rerender } = setup();
    expect(result.current.loading).toBe(true);

    act(() => result.current.onStyleData());
    act(() => result.current.onLoad());
    rerender({ enabled: true, incidentsReady: true });
    act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS * 2));

    expect(result.current.loading).toBe(false);
    expect(result.current.failed).toBe(false);
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('reports the step that never arrived once the timeout passes, and fails', () => {
    const { result } = setup(true);

    act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS - 1));
    expect(result.current.failed).toBe(false);

    act(() => vi.advanceTimersByTime(1));
    expect(result.current.failed).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "Map still loading after 20s, waiting for the map's load event",
      expect.objectContaining({
        tags: expect.objectContaining({ map_load_waiting_for: 'map' }),
      })
    );
  });

  it('only counts time with the page in view', () => {
    const { result } = setup();

    act(() => setVisibility('hidden'));
    act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS * 2));
    act(() => setVisibility('visible'));
    act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS - 1));
    expect(result.current.failed).toBe(false);

    act(() => vi.advanceTimersByTime(1));
    expect(result.current.failed).toBe(true);
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "Map still loading after 20s, waiting for the map's load event and the first incident list",
      expect.anything()
    );
  });

  it('fails straight away when the style request fails', () => {
    const { result } = setup(true);

    act(() => result.current.onError(mapError(new Error('Failed to fetch'))));

    expect(result.current.failed).toBe(true);
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS));
    expect(Sentry.captureMessage).not.toHaveBeenCalled();
  });

  it('keeps loading through tile errors, reporting each source once', () => {
    const { result } = setup(true);

    act(() => result.current.onStyleData());
    act(() => result.current.onError(mapError(new Error('Forbidden'), 'a')));
    act(() => result.current.onError(mapError(new Error('Forbidden'), 'a')));
    act(() => result.current.onLoad());

    expect(result.current.failed).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it('clears the failure if the map loads after the timeout', () => {
    const { result } = setup(true);

    act(() => vi.advanceTimersByTime(MAP_LOAD_TIMEOUT_MS));
    expect(result.current.failed).toBe(true);

    act(() => result.current.onLoad());
    expect(result.current.failed).toBe(false);
  });

  it('starts the load over on retry', () => {
    const { result } = setup(true);

    act(() => result.current.onError(mapError(new Error('Failed to fetch'))));
    act(() => result.current.retry());

    expect(result.current.attempt).toBe(1);
    expect(result.current.failed).toBe(false);
    expect(result.current.loading).toBe(true);

    // The same style error on the new attempt is reported again and fails again.
    act(() => result.current.onError(mapError(new Error('Failed to fetch'))));
    expect(result.current.failed).toBe(true);
    expect(Sentry.captureException).toHaveBeenCalledTimes(2);

    act(() => result.current.retry());
    act(() => result.current.onStyleData());
    act(() => result.current.onLoad());
    expect(result.current.loading).toBe(false);
    expect(result.current.failed).toBe(false);
  });
});
