import type { CarSpecs } from '../types/car.types';
import { efficiencyOf } from '../utils/efficiency';
import { displayModelLabel } from '../utils/trimLabel';
import Gauge, { type GaugeTone } from './Gauge';
import RatingStars from './RatingStars';
import { t } from '../i18n';
import { fmtDecimal, fmtNumber } from '../i18n/format';

interface Reading {
  value: number;
  text: string;
}

interface Metric {
  key: string;
  label: string;
  unit?: string;
  lowerIsBetter: boolean;
  /** Each car's figure, or null where it has none on file. */
  readings: Array<Reading | null>;
  /** Stars instead of a dial. */
  stars?: boolean;
}

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Better, worse or level against the cars beside it. */
function toneOf(value: number, middle: number, lowerIsBetter: boolean): GaugeTone {
  const ratio = value / middle;
  if (ratio > 0.97 && ratio < 1.03) return 'even';
  return ratio < 1 === lowerIsBetter ? 'good' : 'bad';
}

/**
 * The cars side by side as instruments: fuel use and power each on a dial
 * set against the cars' own middle, the crash rating in stars, and the best
 * of each marked. A figure only one car has, or all share, is not a contest
 * and is left to the table below.
 */
export default function CompareDials({ cars }: { cars: CarSpecs[] }) {
  if (cars.length < 2) return null;

  const efficiencies = cars.map((car) => efficiencyOf(car, 'combined'));
  const units = new Set(efficiencies.filter(Boolean).map((e) => e!.unit));
  const metrics: Metric[] = [
    {
      key: 'fuel',
      label: units.has('kWh/100 km') ? t('Energy use') : t('Fuel use'),
      unit: [...units][0],
      lowerIsBetter: true,
      // Litres and kilowatt-hours are not one scale: dials only where all read alike.
      readings:
        units.size === 1
          ? efficiencies.map((e) => (e ? { value: e.value, text: e.figure } : null))
          : [],
    },
    {
      key: 'power',
      label: t('Power'),
      unit: t('hp'),
      lowerIsBetter: false,
      readings: cars.map((car) =>
        car.engine.horsepower
          ? { value: car.engine.horsepower, text: fmtNumber(car.engine.horsepower) }
          : null,
      ),
    },
    {
      key: 'safety',
      label: t('Crash rating'),
      lowerIsBetter: false,
      stars: true,
      readings: cars.map((car) =>
        car.safetyRating?.overall
          ? { value: car.safetyRating.overall, text: String(car.safetyRating.overall) }
          : null,
      ),
    },
  ].filter((metric) => {
    const known = metric.readings.filter(Boolean) as Reading[];
    return known.length >= 2 && new Set(known.map((r) => r.value)).size > 1;
  });
  if (!metrics.length) return null;

  const names = cars.map((car) => `${car.make} ${displayModelLabel(car)}`);
  const years = new Set(cars.map((car) => car.year));
  const cols = cars.length >= 4 ? 'grid-cols-4' : cars.length === 3 ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <section
      aria-labelledby="head-to-head"
      className="mb-6 sm:mb-8 pb-5 sm:pb-6 border-b border-zinc-800"
    >
      <h2 id="head-to-head" className="eyebrow mb-3">
        {t('Head to head')}
      </h2>
      <div className="space-y-2">
        {metrics.map((metric) => {
          const known = metric.readings.filter(Boolean) as Reading[];
          const middle = average(known.map((r) => r.value));
          const best = metric.lowerIsBetter
            ? Math.min(...known.map((r) => r.value))
            : Math.max(...known.map((r) => r.value));
          return (
            <div key={metric.key} className="border border-white/10 bg-zinc-950/70">
              <p className="px-3 sm:px-4 pt-3 text-[13px] text-zinc-300">
                {metric.label}
                {metric.unit && <span className="text-zinc-500"> · {metric.unit}</span>}
                <span className="text-zinc-500">
                  {' · '}
                  {metric.lowerIsBetter ? t('lower is better') : t('higher is better')}
                </span>
              </p>
              <ul className={`grid ${cols} divide-x divide-white/10`}>
                {cars.map((car, i) => {
                  const reading = metric.readings[i];
                  const isBest = reading?.value === best;
                  return (
                    <li key={car.id} className="min-w-0 px-3 sm:px-4 pt-2 pb-3">
                      <p className="text-xs text-zinc-500 truncate">
                        {years.size > 1 ? `${car.year} ` : ''}
                        {names[i]}
                      </p>
                      {reading ? (
                        <div className="mt-1 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`text-2xl sm:text-[1.75rem] font-semibold leading-none tabular-nums tracking-[-0.03em] ${isBest ? 'text-white' : 'text-zinc-300'}`}
                            >
                              {reading.text}
                            </span>
                            {metric.stars && (
                              <RatingStars
                                stars={reading.value}
                                className="w-3 h-3 sm:w-3.5 sm:h-3.5"
                              />
                            )}
                          </span>
                          {!metric.stars && (
                            <Gauge
                              car={reading.value}
                              typical={middle}
                              tone={toneOf(reading.value, middle, metric.lowerIsBetter)}
                              label={t('{car} against the cars’ middle, {middle}', {
                                car: [reading.text, metric.unit].filter(Boolean).join(' '),
                                middle: [
                                  fmtDecimal(middle, metric.key === 'fuel' ? 1 : 0),
                                  metric.unit,
                                ]
                                  .filter(Boolean)
                                  .join(' '),
                              })}
                              className="w-16 sm:w-20 shrink-0"
                            />
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-zinc-500">{t('Not on file')}</p>
                      )}
                      {isBest && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                          <span aria-hidden className="w-1.5 h-1.5 bg-current" />
                          {t('Best')}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
