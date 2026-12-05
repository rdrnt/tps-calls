import * as Sentry from '@sentry/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ErrorEvent } from 'react-map-gl/mapbox';

/** How long the loader can stay up, with the page in view, before the load counts as stuck. */
export const MAP_LOAD_TIMEOUT_MS = 20_000;

type MissingStep = 'map' | 'incidents' | 'both';

const MISSING_STEP_MESSAGES: Record<MissingStep, string> = {
  map: "the map's load event",
  incidents: 'the first incident list',
  both: "the map's load event and the first incident list",
};

const reportStuckLoad = (
  step: MissingStep,
  styleLoaded: boolean,
  attempt: number
) => {
  Sentry.captureMessage(
    `Map still loading after ${MAP_LOAD_TIMEOUT_MS / 1000}s, waiting for ${MISSING_STEP_MESSAGES[step]}`,
    {
      level: 'warning',
      tags: {
        map_load_waiting_for: step,
        map_style_loaded: styleLoaded,
        map_load_attempt: attempt + 1,
      },
      extra: { online: navigator.onLine },
    }
  );
};

const reportMapError = (
  error: ErrorEvent['error'],
  sourceId: string | undefined,
  state: { mapLoaded: boolean; styleLoaded: boolean }
) => {
  // Mapbox's request errors carry the status and URL; the URL's query has the access token.
  const status = 'status' in error ? error.status : undefined;
  const url =
    'url' in error && typeof error.url === 'string'
      ? error.url.split('?')[0]
      : undefined;
  const context = {
    tags: {
      map_loaded: state.mapLoaded,
      map_style_loaded: state.styleLoaded,
      ...(sourceId && { map_source: sourceId }),
    },
    extra: { status, url },
  };
  if (error instanceof Error) {
    Sentry.captureException(error, context);
  } else {
    // Style validation errors aren't Errors; reporting the message groups them by what they say.
    Sentry.captureMessage(`Map error: ${error.message}`, {
      level: 'error',
      ...context,
    });
  }
};

interface MapLoadOptions {
  /** False when the browser can't draw the map, so there's nothing to wait for. */
  enabled: boolean;
  /** Whether the first incident list has arrived from Firestore. */
  incidentsReady: boolean;
}

/**
 * Tracks the map's first load: the map's load event plus the first incident list.
 * A load that errors before the style arrives, or is still going after the timeout,
 * fails and is reported to Sentry; `retry` starts it over.
 */
const useMapLoad = ({ enabled, incidentsReady }: MapLoadOptions) => {
  // Keys the map and the incident listener, so a retry remounts both.
  const [attempt, setAttempt] = useState(0);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // The first reveal ends the load, so a later refetch of the incidents doesn't bring the loader back.
  const [finished, setFinished] = useState(false);
  if (isMapLoaded && incidentsReady && !finished) setFinished(true);

  const styleLoaded = useRef(false);
  const reportedErrors = useRef(new Set<string>());

  const loading = enabled && !finished && !failed;

  const onTimeout = useEffectEvent(() => {
    const step = isMapLoaded ? 'incidents' : incidentsReady ? 'map' : 'both';
    reportStuckLoad(step, styleLoaded.current, attempt);
    setFailed(true);
  });

  // Hidden tabs don't draw, so the map can't load in one; the wait starts over when the page is back in view.
  useEffect(() => {
    if (!loading) return;
    let timer: number | undefined;
    const restart = () => {
      window.clearTimeout(timer);
      timer =
        document.visibilityState === 'visible'
          ? window.setTimeout(() => onTimeout(), MAP_LOAD_TIMEOUT_MS)
          : undefined;
    };
    restart();
    document.addEventListener('visibilitychange', restart);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', restart);
    };
  }, [loading]);

  const onError = (event: ErrorEvent) => {
    // react-map-gl only logs map errors itself when there's no handler.
    console.error(event.error);
    const sourceId =
      'sourceId' in event && typeof event.sourceId === 'string'
        ? event.sourceId
        : undefined;
    // Every failed tile raises its own error, so report each source or message once per attempt.
    const key = sourceId ?? event.error.message;
    if (!reportedErrors.current.has(key)) {
      reportedErrors.current.add(key);
      reportMapError(event.error, sourceId, {
        mapLoaded: isMapLoaded,
        styleLoaded: styleLoaded.current,
      });
    }
    // Without its style the map never loads; tile, sprite and import errors still let it finish.
    if (!styleLoaded.current) setFailed(true);
  };

  const retry = () => {
    styleLoaded.current = false;
    reportedErrors.current.clear();
    setIsMapLoaded(false);
    setFailed(false);
    setAttempt(value => value + 1);
  };

  return {
    attempt,
    isMapLoaded,
    loading,
    failed: failed && !finished,
    onLoad: () => setIsMapLoaded(true),
    // Mapbox raises this once the style has arrived, and again on later style changes.
    onStyleData: () => {
      styleLoaded.current = true;
    },
    onError,
    retry,
  };
};

export default useMapLoad;
