import { FunctionComponent, useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import {
  CityAverageComparison,
  formatCityChange,
  formatCrimeCount,
  formatRatePerResidents,
  getNeighbourhoodCallContext,
  getNeighbourhoodContext,
  NeighbourhoodCallContext,
  TorontoPoliceIncident,
} from '@rdrnt/tps-calls-shared';

import { Typography } from '../../Typography';
import { cn } from '../../../lib/utils';
import * as Analytics from '../../../helpers/analytics';
import { formatDivision } from '../../../helpers/division';
import { useAppSelector } from '../../../store';
import { LocalIncident } from '../../../types';

const OGL_URL = 'https://www.ontario.ca/page/open-government-licence-ontario';

const COMPARISON_LABELS: Record<CityAverageComparison, string> = {
  above: 'above the city average',
  near: 'near the city average',
  below: 'below the city average',
};

// The bar's right end sits past both rates, so the city mark is never pinned
// to an edge and twice the city rate lands near the end.
const METER_HEADROOM = 1.15;

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

interface Stat {
  title: string;
  value: string;
  trend?: NeighbourhoodCallContext['trend'];
  rate: number;
  cityRate: number;
  comparison: CityAverageComparison;
}

/**
 * The neighbourhood's rate as a filled bar with a mark at the city rate, so
 * the comparison reads at a glance. Amber rather than red when above, so it
 * reads as context, not a warning.
 */
const RateMeter: FunctionComponent<{ stat: Stat }> = ({ stat }) => {
  const max = Math.max(stat.rate, stat.cityRate * 2) * METER_HEADROOM;
  const toPercent = (value: number) =>
    `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`;

  return (
    <div aria-hidden className="bg-muted relative my-1 h-1.5 rounded-full">
      <div
        className={cn(
          'h-full rounded-full',
          stat.comparison === 'above'
            ? 'bg-amber-600 dark:bg-amber-400'
            : 'bg-muted-foreground'
        )}
        style={{ width: toPercent(stat.rate) }}
      />
      <div
        className="bg-foreground absolute -top-[3px] -ml-px h-3 w-0.5 rounded-full"
        style={{ left: toPercent(stat.cityRate) }}
      />
    </div>
  );
};

const StatRow: FunctionComponent<{ stat: Stat }> = ({ stat }) => {
  const rate = formatRatePerResidents(stat.rate);
  const cityRate = formatRatePerResidents(stat.cityRate);
  const { trend } = stat;
  const TrendIcon = trend?.direction === 'up' ? TrendingUp : TrendingDown;

  return (
    <div className="flex flex-col gap-2 p-4">
      <p className="text-muted-foreground text-xs font-medium">{stat.title}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-3xl font-bold tabular-nums">{stat.value}</p>
        {trend && (
          <div className="text-muted-foreground flex flex-col items-end text-xs">
            <p className="flex items-center gap-1">
              <TrendIcon aria-hidden className="size-4" />
              <span className="sr-only">{trend.direction}</span>
              {trend.percent}% vs year before
            </p>
            {/* Calls rose citywide between years, so the neighbourhood's
                change is shown with the city's to keep it from reading as a
                local jump. */}
            {trend.cityChangePercent !== undefined && (
              <p>{formatCityChange(trend.cityChangePercent)}</p>
            )}
          </div>
        )}
      </div>
      <RateMeter stat={stat} />
      {/* Doubles as the meter's legend: the mark beside "city" is the one on
          the bar. */}
      <div className="text-muted-foreground flex flex-wrap justify-between gap-x-3 text-xs">
        <p className="text-foreground">
          {rate}
          <span className="sr-only">
            , {COMPARISON_LABELS[stat.comparison]}
          </span>
        </p>
        <p className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="bg-foreground h-2.5 w-0.5 rounded-full"
          />
          city: {cityRate}
        </p>
      </div>
    </div>
  );
};

interface NeighbourhoodSectionProps {
  incident?: Pick<LocalIncident, 'type' | 'name'> & {
    data?: Partial<TorontoPoliceIncident>;
  };
}

/**
 * Historical crime figures and calls to police for the incident's
 * neighbourhood, as a grouped list. Past totals, so it's worded and coloured to
 * avoid implying current risk. Hidden when there's no crime or call figure.
 */
const NeighbourhoodSection: FunctionComponent<NeighbourhoodSectionProps> = ({
  incident,
}) => {
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Counts opening the details only, not closing them.
  const toggleDetails = () => {
    if (!detailsOpen) {
      Analytics.event({
        category: 'UI',
        action: Analytics.UI.SHOW_AREA_DATA_DETAILS,
      });
    }
    setDetailsOpen(!detailsOpen);
  };
  const { data, calls } = useAppSelector(state => state.neighbourhoodCrime);
  const neighbourhoodId = incident?.data?.neighbourhoodId;
  const crime = getNeighbourhoodContext(data, {
    neighbourhoodId,
    crimeCategory: incident?.data?.crimeCategory,
  });
  const callContext = incident
    ? getNeighbourhoodCallContext(calls, data, {
        neighbourhoodId,
        type: incident.type,
        name: incident.name,
      })
    : undefined;
  if (!crime && !callContext) return null;

  const name =
    crime?.neighbourhoodName ??
    (neighbourhoodId ? data?.neighbourhoods[neighbourhoodId]?.name : undefined);
  const rawDivision = incident?.data?.division;
  // Only numbered divisions ("D52" → "52 Division"); units like "HP" cover the
  // whole city, so they're left out here.
  const division =
    rawDivision && /^D\d+$/i.test(rawDivision)
      ? formatDivision(rawDivision)
      : undefined;

  const stats: Stat[] = [];
  if (crime) {
    stats.push({
      title: capitalize(`reported ${crime.categoryLabel} · ${crime.year}`),
      value: formatCrimeCount(crime.count),
      rate: crime.ratePer1000,
      cityRate: crime.cityRatePer1000,
      comparison: crime.comparison,
    });
  }
  if (callContext) {
    stats.push({
      title: capitalize(`${callContext.callsLabel} · past 12 months`),
      value: formatCrimeCount(callContext.count),
      trend: callContext.trend,
      rate: callContext.ratePer1000,
      cityRate: callContext.cityRatePer1000,
      comparison: callContext.comparison,
    });
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="area-title">
      <div>
        <Typography variant="h5" id="area-title">
          About the area
        </Typography>
        {(name || division) && (
          <p className="text-muted-foreground text-sm">
            {[name, division].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
      <div className="bg-muted/60 divide-border divide-y overflow-hidden rounded-xl">
        {stats.map(stat => (
          <StatRow key={stat.title} stat={stat} />
        ))}
      </div>
      <div className="text-muted-foreground flex flex-col gap-2 px-4 text-xs">
        <p>
          Calls aren&apos;t confirmed crimes. These totals look back over past
          months and years, not at what&apos;s happening now. Source: Toronto
          Police Service.{' '}
          <button
            type="button"
            aria-expanded={detailsOpen}
            aria-controls="area-details"
            onClick={toggleDetails}
            className="text-tpscalls-primary hover:underline"
          >
            {detailsOpen ? 'Show less' : 'About this data'}
          </button>
        </p>
        {detailsOpen && (
          <p id="area-details">
            Calls to police come from the Toronto Police Service&apos;s public
            calls-for-service feed, as recorded by tpscalls. Crime figures and
            populations come from Toronto Police Service neighbourhood crime
            data, used under the{' '}
            <a
              href={OGL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-tpscalls-primary hover:underline"
            >
              Open Government Licence – Ontario
            </a>
            .
          </p>
        )}
      </div>
    </section>
  );
};

export default NeighbourhoodSection;
