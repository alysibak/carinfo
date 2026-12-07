import { bandRange, KM_BAND_COUNT, medianKm } from '@carinfo/shared/km-bands';
import type { ComplaintSummary } from '../types/car.types';
import { complaintPart } from '../utils/recalls';
import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';

/** The chart's span: the open last band, 250,000 km and up, is drawn 50,000 km wide. */
const SPAN = bandRange(KM_BAND_COUNT - 1)[1];
/** The distances marked under the chart, in thousands of km. */
const MARKS = [0, 50, 100, 150, 200, 250];

const km = (value: number) => fmtNumber(value);

/**
 * How far the cars had gone when their owners complained, from the complaints
 * that give the distance on the clock: how many came in each band of
 * kilometres, drawn to scale (a 50,000 km band twice as wide as a 25,000 km
 * one, so each bar's area is its count), and the distance under which half
 * came, for the year and for each of its parts complained of most. A recent
 * year's cars have not gone far yet, which is said.
 */
export default function ComplaintKm({
  complaints,
  recent,
}: {
  complaints: ComplaintSummary;
  /** The model year is recent: its cars have not had time to go far. */
  recent?: boolean;
}) {
  const bands = complaints.km;
  if (!bands) return null;
  const total = bands.reduce((sum, count) => sum + count, 0);
  const half = medianKm(bands);
  if (!total || half == null) return null;
  const perKm = bands.map((count, band) => {
    const [low, high] = bandRange(band);
    return count / (high - low);
  });
  const most = Math.max(...perKm);
  const described = bands
    .map((count, band) => {
      const [low, high] = bandRange(band);
      return band === KM_BAND_COUNT - 1
        ? t('{count} from {low} km up', { count: fmtNumber(count), low: km(low) })
        : t('{count} from {low} to {high} km', {
            count: fmtNumber(count),
            low: km(low),
            high: km(high),
          });
    })
    .join(', ');
  const parts = complaints.parts
    .map(([part]) => [part, complaints.partKm?.[part]] as const)
    .flatMap(([part, partBands]) => {
      const partHalf = partBands && medianKm(partBands);
      return partHalf == null ? [] : [{ part, half: partHalf }];
    });

  return (
    <div className="mt-6 border-t border-zinc-900 pt-5">
      <h3 className="text-sm font-semibold text-white">{t('How far the cars had gone')}</h3>
      <p className="text-xs text-zinc-400 mt-1 mb-4">
        {t('In the {count} complaints that give the distance on the clock.', {
          count: fmtNumber(total),
        })}
        {recent && ` ${t('Its cars have not had time to go far yet, so the distances run low.')}`}
      </p>
      <div
        role="img"
        aria-label={t('Complaints by distance: {bands}.', { bands: described })}
        className="flex items-end h-16 border-b border-zinc-700"
      >
        {perKm.map((rate, band) => {
          const [low, high] = bandRange(band);
          return (
            <div
              key={band}
              className="h-full flex items-end px-px"
              style={{ width: `${(100 * (high - low)) / SPAN}%` }}
            >
              <div
                className="w-full bg-zinc-400"
                style={{ height: rate ? `${Math.max(3, (100 * rate) / most)}%` : 0 }}
              />
            </div>
          );
        })}
      </div>
      <div className="relative h-4 mt-1 text-[11px] text-zinc-500 tabular-nums" aria-hidden>
        {MARKS.map((mark, i) => (
          <span
            key={mark}
            className={`absolute top-0 ${i === 0 ? '' : '-translate-x-1/2'}`}
            style={{ left: `${(100 * mark * 1000) / SPAN}%` }}
          >
            {i === MARKS.length - 1 ? `${mark}+` : mark}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-zinc-500 text-right" aria-hidden>
        {t('thousand km')}
      </p>
      <p className="text-sm text-zinc-300 mt-3">
        {t('Half had gone less than {km} km.', { km: km(half) })}
      </p>
      {parts.length > 0 && (
        <ul className="mt-2 space-y-1.5 text-sm" aria-label={t('By part')}>
          {parts.map(({ part, half: partHalf }) => (
            <li key={part} className="flex items-baseline justify-between gap-3">
              <span className="text-zinc-400 min-w-0">{complaintPart(part)}</span>
              <span className="text-zinc-300 tabular-nums shrink-0">
                {t('half under {km} km', { km: km(partHalf) })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
