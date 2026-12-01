import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { CarDashboard, ClassSpreadMetric } from '../types/car.types';
import { displayVehicleTitle } from '../utils/trimLabel';
import { fmtMoney, fmtNumber } from '../i18n/format';
import { msg, t } from '../i18n';
import { inSentence } from '../utils/classSpread';
import { Chevron, foldSummaryClass } from './ui';

const CU_FT_TO_L = 28.3168;

interface Measure {
  id: ClassSpreadMetric;
  label: string;
  /** A stored figure as read: litres from cubic feet, metres from centimetres. */
  show: (value: number) => string;
  /** "Uses more fuel than {share}", and the other way. */
  more: string;
  less: string;
  /** The side that costs less, where there is one: said in colour. */
  thrifty?: 'less';
}

type Comparison = NonNullable<CarDashboard['classComparison']>;

function measures(comparison: Comparison, trunk: boolean): Measure[] {
  const electric = comparison.fuel?.unit === 'kWh/100 km';
  const litres = (cuFt: number) => `${fmtNumber(Math.round(cuFt * CU_FT_TO_L))} L`;
  return [
    {
      id: 'fuel',
      label: electric ? msg('Energy use') : msg('Fuel use'),
      show: (v) =>
        `${fmtNumber(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${comparison.fuel?.unit ?? ''}`,
      more: electric ? msg('Uses more energy than {share}') : msg('Uses more fuel than {share}'),
      less: electric ? msg('Uses less energy than {share}') : msg('Uses less fuel than {share}'),
      thrifty: 'less',
    },
    {
      id: 'annualCost',
      label: msg('Running cost a year (est.)'),
      show: fmtMoney,
      more: msg('Costs more a year than {share}'),
      less: msg('Costs less a year than {share}'),
      thrifty: 'less',
    },
    {
      id: 'horsepower',
      label: msg('Power'),
      show: (v) => `${fmtNumber(v)} hp`,
      more: msg('More power than {share}'),
      less: msg('Less power than {share}'),
    },
    {
      id: 'luggage',
      label: trunk ? msg('Trunk') : msg('Cargo space'),
      show: litres,
      more: trunk ? msg('A bigger trunk than {share}') : msg('More cargo space than {share}'),
      less: trunk ? msg('A smaller trunk than {share}') : msg('Less cargo space than {share}'),
    },
    {
      id: 'passenger',
      label: msg('Room inside'),
      show: litres,
      more: msg('More room inside than {share}'),
      less: msg('Less room inside than {share}'),
    },
    {
      id: 'length',
      label: msg('Length'),
      show: (v) =>
        `${fmtNumber(v / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`,
      more: msg('Longer than {share}'),
      less: msg('Shorter than {share}'),
    },
    {
      id: 'weight',
      label: msg('Weight'),
      show: (v) => `${fmtNumber(v)} kg`,
      more: msg('Heavier than {share}'),
      less: msg('Lighter than {share}'),
    },
    {
      id: 'value',
      label: msg('Estimated value'),
      show: fmtMoney,
      more: msg('Priced above {share}'),
      less: msg('Priced below {share}'),
      thrifty: 'less',
    },
  ];
}

interface Row {
  measure: Measure;
  car: number;
  median: number;
  rivals: Array<{ name: string; path?: string; value: number }>;
}

/**
 * Every rival's figure, measure by measure, lowest to highest with the car
 * among them, folded under the alternatives: the scorecard at the top of the
 * page says where the car stands, in words; this is for whoever wants the
 * list behind it.
 */
export default function RivalFigures({ dashboard }: { dashboard: CarDashboard }) {
  const comparison = dashboard.classComparison;
  const { car } = dashboard;
  const trunk =
    car.bodyStyle === 'sedan' || car.bodyStyle === 'coupe' || car.bodyStyle === 'convertible';

  const rows = useMemo<Row[]>(() => {
    const spread = comparison?.spread;
    if (!comparison || !spread) return [];
    return measures(comparison, trunk).flatMap((measure) => {
      const figure = comparison[measure.id];
      const values = spread.values[measure.id];
      if (!figure || !values || values.length < 3) return [];
      return [
        {
          measure,
          car: figure.car,
          median: figure.median,
          rivals: values.map(([index, value]) => ({ ...spread.rivals[index], value })),
        },
      ];
    });
  }, [comparison, trunk]);

  if (!comparison || rows.length < 2) return null;
  const name = displayVehicleTitle(car);

  return (
    <section aria-labelledby="rival-figures" className="border-t border-zinc-900">
      <div className="page-wrap-wide section-y-tight">
        <details className="group/rivals">
          <summary className={`${foldSummaryClass} items-start`}>
            <span className="min-w-0">
              <span id="rival-figures" className="block block-title">
                {t('Every rival’s figure')}
              </span>
              <span className="block mt-1 text-sm text-zinc-400">
                {t(
                  'The {count} other {class} models from {from} to {to}, lowest to highest, each at its typical version.',
                  {
                    count: comparison.models,
                    class: inSentence(comparison.className),
                    from: comparison.years.min,
                    to: comparison.years.max,
                  },
                )}
              </span>
            </span>
            <Chevron className="mt-2 w-4 h-4 text-zinc-500 group-open/rivals:rotate-180" />
          </summary>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
            {rows.map((row) => {
              const sorted = [
                ...row.rivals,
                { name, path: undefined, value: row.car, own: true as const },
              ].sort((a, b) => a.value - b.value);
              return (
                <div key={row.measure.id} className="min-w-0">
                  <h3 className="text-xs uppercase tracking-[0.12em] text-zinc-500 mb-1.5">
                    {t(row.measure.label)}
                  </h3>
                  <ol className="text-[13px] space-y-0.5">
                    {sorted.map((entry) => (
                      <li
                        key={entry.name}
                        className={`flex justify-between gap-3 ${'own' in entry ? 'text-accent font-semibold' : 'text-zinc-300'}`}
                      >
                        {entry.path ? (
                          <Link
                            to={entry.path}
                            className="truncate hover:text-white hover:underline"
                          >
                            {entry.name}
                          </Link>
                        ) : (
                          <span className="truncate">{entry.name}</span>
                        )}
                        <span className="tabular-nums shrink-0">
                          {row.measure.show(entry.value)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </details>
      </div>
    </section>
  );
}
