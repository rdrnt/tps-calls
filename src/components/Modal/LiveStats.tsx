import * as React from 'react';
import { ChevronRightIcon, InfoIcon, LoaderCircleIcon } from 'lucide-react';
import {
  CommonCallType,
  getRecentCallStats,
  RecentCallStats,
  TPS_FEED_WINDOW_HOURS,
  WEAPONS_OR_VIOLENCE_CALL_TYPES,
} from '@rdrnt/tps-calls-shared';

import { ModalProps } from './types';
import * as Analytics from '../../helpers/analytics';
import {
  formatCallCount,
  formatClockTime,
  formatHourRange,
  formatTimeAgo,
} from '../../helpers/recentCalls';
import { DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Typography } from '../Typography';
import { RecentCallsListener } from '../Listeners';
import useSelectIncident from '../../hooks/useSelectIncident';
import { useAppDispatch, useAppSelector, useAppStore } from '../../store';
import { setIncidentFilter, toggleDrawer } from '../../store/actions';

// Often enough that the relative times and 15-minute buckets move on their own.
const TICK_MS = 30_000;

const CHART_WIDTH = 320;
const CHART_HEIGHT = 96;
// Keeps the peak's 2px line clear of the card's top edge.
const CHART_HEADROOM = 0.9;
const HOUR_MS = 60 * 60_000;
// Clock times at the start, middle and end of the chart
const AXIS_HOURS_AGO = [TPS_FEED_WINDOW_HOURS, TPS_FEED_WINDOW_HOURS / 2, 0];
// TPS's Public Safety Data Portal, which publishes the calls feed
const SOURCE_URL = 'https://data.tps.ca/';

const useNow = () => {
  const [now, setNow] = React.useState(Date.now);
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

/**
 * A smooth line through the points as an SVG path. Monotone (Fritsch–Carlson)
 * tangents, so the curve never dips below zero or bulges past a peak.
 */
const smoothLine = (points: [number, number][]): string => {
  const n = points.length;
  if (n < 2) return n ? `M${points[0][0]},${points[0][1]}` : '';

  const dx = points[1][0] - points[0][0];
  const slopes = points.slice(1).map(([, y], i) => (y - points[i][1]) / dx);
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];
    const [before, after] = [slopes[i - 1], slopes[i]];
    return before * after <= 0 ? 0 : (before + after) / 2;
  });
  slopes.forEach((slope, i) => {
    if (slope === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      return;
    }
    const a = tangents[i] / slope;
    const b = tangents[i + 1] / slope;
    const length = a * a + b * b;
    if (length > 9) {
      const scale = 3 / Math.sqrt(length);
      tangents[i] = scale * a * slope;
      tangents[i + 1] = scale * b * slope;
    }
  });

  let path = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    path +=
      ` C${x0 + dx / 3},${y0 + (tangents[i] * dx) / 3}` +
      ` ${x1 - dx / 3},${y1 - (tangents[i + 1] * dx) / 3}` +
      ` ${x1},${y1}`;
  }
  return path;
};

const CallsChart: React.FunctionComponent<{
  buckets: number[];
  total: number;
  now: number;
}> = ({ buckets, total, now }) => {
  const gradientId = React.useId();
  const max = Math.max(...buckets, 1);
  const points = buckets.map((count, index): [number, number] => [
    (index / (buckets.length - 1)) * CHART_WIDTH,
    CHART_HEIGHT - (count / max) * CHART_HEIGHT * CHART_HEADROOM,
  ]);
  const line = smoothLine(points);
  const area = `${line} L${CHART_WIDTH},${CHART_HEIGHT} L0,${CHART_HEIGHT} Z`;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="live-calls-in">
      <Typography variant="h5" id="live-calls-in">
        Calls coming in
      </Typography>
      <div className="bg-muted/60 flex flex-col gap-2 rounded-xl p-4">
        <svg
          role="img"
          aria-label={`${formatCallCount(total)} in the last 4 hours. Calls per 15 minutes, oldest first: ${buckets.join(', ')}.`}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
          className="text-tpscalls-primary h-24 w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.3} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div
          aria-hidden
          className="text-muted-foreground flex justify-between text-xs"
        >
          {AXIS_HOURS_AGO.map(hours => (
            <span key={hours}>{formatClockTime(now - hours * HOUR_MS)}</span>
          ))}
        </div>
      </div>
      <p className="text-muted-foreground px-4 text-xs">
        Toronto Police Service publishes calls about 20 minutes after they come
        in.
      </p>
    </section>
  );
};

// TPS's names in sentence case, e.g. "Person with a gun"
const WEAPONS_OR_VIOLENCE_TYPES = WEAPONS_OR_VIOLENCE_CALL_TYPES.map(
  ({ name }) => name.charAt(0) + name.slice(1).toLowerCase()
);

const WeaponsOrViolenceInfo: React.FunctionComponent = () => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        type="button"
        aria-label="How weapons or violence calls are counted"
        className="text-tpscalls-primary focus-visible:ring-ring rounded-full focus-visible:ring-2 focus-visible:outline-hidden"
      >
        <InfoIcon aria-hidden className="size-4" />
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" className="flex flex-col gap-2 text-sm">
      <p className="font-medium">Weapons or violence</p>
      <p className="text-muted-foreground">
        Counts these types of calls from the last 4 hours:
      </p>
      <ul className="list-disc pl-5">
        {WEAPONS_OR_VIOLENCE_TYPES.map(type => (
          <li key={type}>{type}</li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        Calls aren&apos;t confirmed crimes.
      </p>
    </PopoverContent>
  </Popover>
);

const SummaryRow: React.FunctionComponent<{
  label: string;
  value: string;
  /** Shown after the label, e.g. a button that explains the figure. */
  info?: React.ReactNode;
}> = ({ label, value, info }) => (
  <div className="flex items-baseline justify-between gap-4 px-4 py-3 text-sm">
    <dt className="flex items-center gap-1.5 self-center">
      {label}
      {info}
    </dt>
    <dd className="text-muted-foreground text-right tabular-nums">{value}</dd>
  </div>
);

const Summary: React.FunctionComponent<{
  stats: RecentCallStats;
  now: number;
}> = ({ stats, now }) => (
  <dl className="bg-muted/60 divide-border divide-y overflow-hidden rounded-xl">
    <div className="flex items-baseline gap-2 px-4 py-4">
      <dt className="sr-only">Calls</dt>
      <dd className="text-4xl font-bold tabular-nums">{stats.total}</dd>
      <dd aria-hidden className="text-muted-foreground text-lg">
        {stats.total === 1 ? 'call' : 'calls'}
      </dd>
    </div>
    <SummaryRow
      label="Weapons or violence"
      value={String(stats.weaponsOrViolence)}
      info={<WeaponsOrViolenceInfo />}
    />
    {stats.busiestHour && (
      <SummaryRow
        label="Busiest hour"
        value={`${formatHourRange(stats.busiestHour.start)} · ${formatCallCount(stats.busiestHour.count)}`}
      />
    )}
    {stats.latestCallAt !== undefined && (
      <SummaryRow
        label="Latest call"
        value={formatTimeAgo(stats.latestCallAt, now)}
      />
    )}
  </dl>
);

const CommonTypes: React.FunctionComponent<{
  types: CommonCallType[];
  onSelect: (type: CommonCallType) => void;
}> = ({ types, onSelect }) => (
  <section className="flex flex-col gap-3" aria-labelledby="live-common">
    <Typography variant="h5" id="live-common">
      Most common
    </Typography>
    <ul className="bg-muted/60 divide-border divide-y overflow-hidden rounded-xl">
      {types.map(type => {
        const share = `${Math.round(type.share * 100)}%`;
        return (
          <li key={type.type}>
            <button
              type="button"
              onClick={() => onSelect(type)}
              aria-label={`${type.name}, ${formatCallCount(type.count)}, ${share}. Show in the incident list`}
              className="hover:bg-muted focus-visible:bg-muted flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors focus-visible:outline-hidden"
            >
              <span className="min-w-0 flex-1 truncate">{type.name}</span>
              <span className="text-muted-foreground tabular-nums">
                {type.count} · {share}
              </span>
              <ChevronRightIcon
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
            </button>
          </li>
        );
      })}
    </ul>
  </section>
);

/**
 * The last 4 hours of calls on TPS's public map, which keeps each call for 4
 * hours whether or not police are still there. Counts of calls to police, not
 * crimes, so the wording and colours stay neutral.
 */
const LiveStatsModal: React.FunctionComponent<ModalProps> = ({ close }) => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const selectIncident = useSelectIncident();
  const { data, status } = useAppSelector(state => state.recentCalls);
  const now = useNow();
  const stats = React.useMemo(
    () => (data ? getRecentCallStats(data.calls, now) : undefined),
    [data, now]
  );

  React.useEffect(() => {
    Analytics.event({ category: 'UI', action: Analytics.UI.SHOW_LIVE_STATS });
  }, []);

  // The stats are current, so drop a date range and search the live list instead.
  const showCallType = (type: CommonCallType) => {
    Analytics.event({
      category: 'UI',
      action: Analytics.UI.FILTER_RECENT_CALL_TYPE,
      label: type.type,
    });
    close();
    if (store.getState().incidents.selected) selectIncident(undefined);
    dispatch(
      setIncidentFilter({ values: { search: type.name, dateRange: undefined } })
    );
    dispatch(toggleDrawer(true));
  };

  let content: React.ReactNode;
  if (stats?.total) {
    content = (
      <>
        <Summary stats={stats} now={now} />
        <CallsChart
          buckets={stats.callsByBucket}
          total={stats.total}
          now={now}
        />
        <CommonTypes types={stats.commonTypes} onSelect={showCallType} />
      </>
    );
  } else if (stats) {
    content = (
      <p className="text-muted-foreground text-sm">
        No calls in the last 4 hours.
      </p>
    );
  } else if (status === 'unavailable') {
    content = (
      <p className="text-muted-foreground text-sm">
        Recent calls aren&apos;t available right now.
      </p>
    );
  } else {
    content = (
      <p
        role="status"
        className="text-muted-foreground flex items-center gap-2 text-sm"
      >
        <LoaderCircleIcon aria-hidden className="size-4 animate-spin" />
        Loading recent calls…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <RecentCallsListener />
      <DialogHeader>
        <DialogTitle>Last 4 hours</DialogTitle>
        {/* Always rendered so the dialog keeps its description for screen
            readers before the first update arrives. */}
        <DialogDescription
          className={data?.updatedAt === undefined ? 'sr-only' : undefined}
        >
          {data?.updatedAt === undefined
            ? 'Calls in the last 4 hours'
            : `Updated ${formatTimeAgo(data.updatedAt, now)}`}
        </DialogDescription>
      </DialogHeader>

      {content}

      {stats && (
        <p className="text-muted-foreground text-xs">
          Source:{' '}
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-tpscalls-primary hover:underline"
          >
            Toronto Police Service
          </a>
          .
        </p>
      )}
    </div>
  );
};

export default LiveStatsModal;
