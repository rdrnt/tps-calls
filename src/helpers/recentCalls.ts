import { format } from 'date-fns';
import type { RecentCall, RecentCallsDocument } from '@rdrnt/tps-calls-shared';

export interface RecentCallsData {
  calls: RecentCall[];
  /** When the backend last wrote the doc, in epoch milliseconds. */
  updatedAt?: number;
}

const isRecentCall = (value: unknown): value is RecentCall => {
  const call = value as Partial<RecentCall> | null;
  return (
    typeof call?.id === 'string' &&
    typeof call.date === 'number' &&
    Number.isFinite(call.date) &&
    typeof call.type === 'string' &&
    typeof call.name === 'string'
  );
};

/**
 * The calls from a `data-ingestion/recent_calls` snapshot, or undefined when
 * the doc has no list. Malformed calls are dropped, since one without a name
 * would break the stats, and the Timestamp becomes epoch ms so Redux only gets
 * plain values.
 */
export const parseRecentCalls = (
  data: unknown
): RecentCallsData | undefined => {
  const doc = data as Partial<RecentCallsDocument> | undefined;
  if (!Array.isArray(doc?.calls)) return undefined;

  const calls = doc.calls
    .filter(isRecentCall)
    .map(({ id, date, type, name }) => ({ id, date, type, name }));
  const updatedAt = doc.updatedAt?.toMillis?.();
  return updatedAt === undefined ? { calls } : { calls, updatedAt };
};

const HOUR = 60 * 60_000;

/** "8–9 PM", or "11 AM–12 PM" when the hour crosses noon or midnight, in local time. */
export const formatHourRange = (start: number): string => {
  const from = new Date(start);
  const to = new Date(start + HOUR);
  const fromPeriod = format(from, 'a');
  const toPeriod = format(to, 'a');
  return fromPeriod === toPeriod
    ? `${format(from, 'h')}–${format(to, 'h')} ${toPeriod}`
    : `${format(from, 'h')} ${fromPeriod}–${format(to, 'h')} ${toPeriod}`;
};

/** "7:05 PM", in local time. */
export const formatClockTime = (time: number): string => format(time, 'h:mm a');

/** "just now" under a minute, then "12 min ago", then "2 hr ago" (rounded down). */
export const formatTimeAgo = (time: number, now: number): string => {
  const minutes = Math.floor(Math.max(0, now - time) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} hr ago`;
};

export const formatCallCount = (count: number): string =>
  `${count} ${count === 1 ? 'call' : 'calls'}`;
