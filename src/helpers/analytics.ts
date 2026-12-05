import * as Sentry from '@sentry/react';
import ReactGAImport from 'react-ga4';
import * as Environment from './environment';

// react-ga4 is CJS; Rolldown surfaces its default export one level deeper than Rollup did.
const ReactGA =
  (ReactGAImport as { default?: typeof ReactGAImport }).default ??
  ReactGAImport;

// Initializes the analytics
export const initialize = () => {
  const { SENTRY_DSN, GOOGLEANALYTICS_KEY } = Environment.config;

  // Initialize Sentry and ReactGA in production
  if (!Environment.isDevelopment) {
    Sentry.init({
      dsn: SENTRY_DSN,
      environment: 'production',
      // v11 collects user info, cookies and bodies by default; keep v10's no-PII baseline.
      dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
      // Errors from extensions, in-app browsers and the OS, not our code.
      ignoreErrors: [
        'runtime.sendMessage',
        'Database deleted by request of the user',
        'AbortError',
        'Java object is gone',
        'Java bridge method invocation error',
        'window.webkit.messageHandlers',
        'WKWebView API client did not respond',
        'window.ethereum',
        'window._META',
        "Can't find variable: _G",
      ],
      denyUrls: [/^(chrome|moz|safari(-web)?)-extension:\/\//],
    });

    ReactGA.initialize(GOOGLEANALYTICS_KEY);
  } else {
    console.info('Not initializing analytics for development build');
  }
};

export type EventCategory = 'UI';

// The actions for the UI
export enum UI {
  SHARE_INCIDENT_TWITTER = 'Shared incident via Twitter',
  SHARE_INCIDENT_URL = 'Shared incident via URL',
  SHOW_PROJECT_INFO = 'Show project info modal',
  SHOW_ANDROID_BETA_MODAL = 'Show Android Beta Modal',
  SHOW_DOWNLOAD_APP_MODAL = 'Show Download App Modal',
  SHOW_LIVE_STATS = 'Show live stats panel',
  FILTER_RECENT_CALL_TYPE = 'Filtered incidents by a recent call type',
  SHOW_AREA_DATA_DETAILS = 'Show area data details',
}

export const pageview = (path: string): void => {
  ReactGA.send({ hitType: 'pageview', page: path, title: path });
};

interface EventParams {
  category: EventCategory;
  action: UI;
  label?: string;
  nonInteraction?: boolean;
}

export const event = ({
  category,
  action,
  label,
  nonInteraction,
}: EventParams): void => {
  ReactGA.event({ category, action, label, nonInteraction });
};
