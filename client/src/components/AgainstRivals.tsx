import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CarDashboard, ClassSpreadMetric } from '../types/car.types';
import { displayVehicleTitle } from '../utils/trimLabel';
import { fmtMoney, fmtNumber } from '../i18n/format';
import { msg, t } from '../i18n';
import { inSentence, lanes, standing } from '../utils/classSpread';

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

/** Pixels between two dots' centres before one steps into another lane, and between lanes. */
const DOT_GAP = 14;
const LANE_STEP = 12;

function Strip({ row, name }: { row: Row; name: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  // The line's width, so dots step aside only where they would really touch.
  const line = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = line.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth || 340));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { car, median, rivals, measure } = row;
  const all = [car, ...rivals.map((r) => r.value)];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.05 || 1;
  lo -= pad;
  hi += pad;
  const at = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const order = rivals
    .map((rival, index) => ({ index, x: at(rival.value) }))
    .sort((a, b) => a.x - b.x);
  // The car keeps the middle lane: rivals beside it step aside.
  const laneOf = new Map<number, number>();
  lanes(
    order.map((o) => o.x),
    [[at(car), 0]],
    (DOT_GAP / width) * 100,
  ).forEach((lane, i) => laneOf.set(order[i].index, lane));
  const { side, n } = standing(
    car,
    rivals.map((r) => r.value),
  );
  const verdict =
    side === 'middle'
      ? t('In the middle of its {count} rivals', { count: rivals.length })
      : t(side === 'more' ? measure.more : measure.less, {
          share:
            n === rivals.length
              ? t('all {count} of its rivals', { count: n })
              : t('{n} of its {count} rivals', { n, count: rivals.length }),
        });
  const tone =
    measure.thrifty && side !== 'middle'
      ? side === 'less'
        ? 'text-accent'
        : 'text-amber-300'
      : 'text-zinc-400';
  const chosen = picked == null ? null : rivals[picked];

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm text-zinc-300">{t(measure.label)}</h3>
        <p className="text-sm font-semibold text-white tabular-nums">{measure.show(car)}</p>
      </div>
      {/* For the eye and the pointer; the same figures are listed in words below. */}
      <div ref={line} aria-hidden className="relative h-14">
        <div className="absolute inset-x-0 top-1/2 h-px bg-zinc-800" />
        <div
          className="absolute top-1/2 h-6 w-px -translate-x-1/2 -translate-y-1/2 bg-zinc-500"
          style={{ left: `${at(median)}%` }}
        />
        {rivals.map((rival, index) => (
          <span
            key={rival.name}
            title={`${rival.name}: ${measure.show(rival.value)}`}
            onClick={() => setPicked(picked === index ? null : index)}
            className={`absolute size-2.5 -translate-x-1/2 -translate-y-1/2 cursor-pointer after:absolute after:-inset-1.5 transition-colors duration-150 ${
              picked === index ? 'bg-white' : 'bg-zinc-500 hover:bg-zinc-200'
            }`}
            style={{
              left: `${at(rival.value)}%`,
              top: `calc(50% + ${(laneOf.get(index) ?? 0) * LANE_STEP}px)`,
            }}
          />
        ))}
        <span
          title={`${name}: ${measure.show(car)}`}
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 bg-accent ring-2 ring-black"
          style={{ left: `${at(car)}%` }}
        />
      </div>
      <p className={`text-[13px] leading-snug min-h-[1.25rem] ${chosen ? 'text-zinc-200' : tone}`}>
        {chosen ? (
          <>
            {chosen.path ? (
              <Link
                to={chosen.path}
                className="underline underline-offset-4 decoration-zinc-600 hover:decoration-zinc-300"
              >
                {chosen.name}
              </Link>
            ) : (
              chosen.name
            )}
            {': '}
            <span className="tabular-nums">{measure.show(chosen.value)}</span>
          </>
        ) : (
          <>
            {verdict}
            <span className="text-zinc-500">
              {' · '}
              {t('typical {value}', { value: measure.show(median) })}
            </span>
          </>
        )}
      </p>
    </div>
  );
}

/**
 * The car among its rivals, measure by measure: every other model of its
 * class in those years as a dot on a line, the car marked, the middle of the
 * class a tick. Where it stands is said in words under each, and every
 * rival's figure is listed, with a link to its page.
 */
export default function AgainstRivals({ dashboard }: { dashboard: CarDashboard }) {
  const comparison = dashboard.classComparison;
  const [all, setAll] = useState(false);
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
  const count = comparison.models;
  const shown = all ? rows : rows.slice(0, 4);

  return (
    <section
      aria-labelledby="against-rivals"
      className="page-wrap-wide section-y-tight border-t border-zinc-900"
    >
      <p className="eyebrow text-accent mb-1">{t('Against its rivals')}</p>
      <h2 id="against-rivals" className="block-title mb-1">
        {t('How it stacks up')}
      </h2>
      <p className="text-sm text-zinc-400 max-w-2xl">
        {t(
          'The {count} other {class} models from {from} to {to}, each at its typical version: one square each. The {name} is the green one; the tick marks the middle of the class.',
          {
            count,
            class: inSentence(comparison.className),
            from: comparison.years.min,
            to: comparison.years.max,
            name,
          },
        )}
      </p>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-5">
        {shown.map((row) => (
          <Strip key={row.measure.id} row={row} name={name} />
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        {rows.length > 4 && (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll((open) => !open)}
            className="btn-ghost min-h-[44px] -ml-2 text-sm"
          >
            {all
              ? t('Fewer measures')
              : t('{count} more: {measures}', {
                  count: rows.length - 4,
                  measures: rows
                    .slice(4)
                    .map((row) => t(row.measure.label).toLowerCase())
                    .join(', '),
                })}
          </button>
        )}
      </div>

      <details className="group/rivals mt-2">
        <summary className="inline-flex items-center min-h-[44px] text-sm text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 cursor-pointer">
          {t('Every rival’s figure')}
        </summary>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5">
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
                        <Link to={entry.path} className="truncate hover:text-white hover:underline">
                          {entry.name}
                        </Link>
                      ) : (
                        <span className="truncate">{entry.name}</span>
                      )}
                      <span className="tabular-nums shrink-0">{row.measure.show(entry.value)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}
