import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { BestSellers as BestSellerList } from '../types/car.types';
import { carPhotoSources } from '../utils/carImages';
import Gauge, { type GaugeTone } from './Gauge';
import CountUp from './CountUp';
import RatingStars from './RatingStars';
import BodyTypeIllustration from './BodyTypeIllustration';
import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';

type BestSeller = BestSellerList['models'][number];

const litresPer100 = (mpg: number) => 235.215 / mpg;

/** Today's day of the year: the featured car changes once a day, not on every visit. */
function dayOfYear(date = new Date()): number {
  return Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86_400_000);
}

/** The middle of a list of figures. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * The home page's sample of what every car page shows: one of the five best
 * sellers, a different one each day, read out as a dashboard would: its fuel
 * use on a dial against the ten best sellers' middle, its crash stars, its
 * owners' complaints and its recalls in Canada. The whole card opens its page.
 */
export default function FeaturedCluster({
  list,
  className = '',
}: {
  list: BestSellerList;
  className?: string;
}) {
  const candidates = list.models.slice(0, 5).filter((m) => m.newest.combinedMpg);
  const model: BestSeller | undefined = candidates[dayOfYear() % Math.max(1, candidates.length)];
  const sources = carPhotoSources(model?.photo);
  const [attempt, setAttempt] = useState(0);
  if (!model?.newest.combinedMpg) return null;

  const { newest } = model;
  const fuel = litresPer100(newest.combinedMpg!);
  const typical = median(
    list.models.flatMap((m) => (m.newest.combinedMpg ? [litresPer100(m.newest.combinedMpg)] : [])),
  );
  const ratio = fuel / typical;
  const tone: GaugeTone = ratio < 0.95 ? 'good' : ratio > 1.05 ? 'bad' : 'even';
  const photo = sources[attempt];

  return (
    <Link
      to={model.path}
      className={`group block border border-zinc-800 bg-zinc-950/90 backdrop-blur-md transition-colors hover:border-zinc-600 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/60 ${className}`}
    >
      <span className="relative block aspect-[16/9] overflow-hidden bg-zinc-900">
        {photo ? (
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setAttempt((n) => n + 1)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <BodyTypeIllustration
            bodyType={newest.bodyStyles[0] ?? 'suv'}
            className="absolute inset-6 h-[calc(100%-3rem)] w-[calc(100%-3rem)] opacity-60"
          />
        )}
        <span className="absolute left-0 top-0 bg-black/85 px-2.5 py-1 text-xs font-semibold text-white">
          {t('No. {rank} in Canada', { rank: model.rank })}
        </span>
        {photo && model.photo?.credit && (
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-2.5 pt-5 pb-1 text-right text-[11px] text-zinc-300 line-clamp-1">
            {t('Photo: {credit}', { credit: model.photo.credit })}
          </span>
        )}
      </span>

      <span className="block px-4 pt-3.5 pb-1">
        <span className="block text-xs text-zinc-500">{t('Today on CarInfo')}</span>
        <span className="mt-0.5 flex items-baseline justify-between gap-3">
          <span className="text-lg font-semibold text-white leading-snug">
            {newest.year} {model.label}
          </span>
          <span
            aria-hidden
            className="text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition"
          >
            →
          </span>
        </span>
      </span>

      {/* Four readouts, as on a dashboard. */}
      <span className="mt-2 grid grid-cols-2 border-t border-zinc-800">
        <span className="col-span-2 flex items-end justify-between gap-3 px-4 py-3 border-b border-zinc-800">
          <span className="min-w-0">
            <span className="block text-xs text-zinc-400">{t('Fuel use')}</span>
            <span className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[2rem] font-semibold leading-none tabular-nums tracking-[-0.03em] text-white">
                <CountUp value={fuel.toFixed(1)} />
              </span>
              <span className="text-sm text-zinc-400">L/100 km</span>
            </span>
            <span
              className={`mt-1.5 block text-xs ${tone === 'good' ? 'text-accent' : tone === 'bad' ? 'text-amber-300' : 'text-zinc-400'}`}
            >
              {tone === 'good'
                ? t('Thriftier than most best sellers')
                : tone === 'bad'
                  ? t('Thirstier than most best sellers')
                  : t('About average for a best seller')}
            </span>
          </span>
          <Gauge
            car={fuel}
            typical={typical}
            tone={tone}
            label={t('Against the ten best sellers: {car}, their middle {typical}', {
              car: `${fuel.toFixed(1)} L/100 km`,
              typical: `${typical.toFixed(1)} L/100 km`,
            })}
            className="w-24 shrink-0"
          />
        </span>
        <span className="px-4 py-3 border-r border-zinc-800">
          <span className="block text-xs text-zinc-400">{t('Crash rating')}</span>
          {newest.safetyStars ? (
            <span className="mt-1 flex items-center gap-2">
              <span className="text-2xl font-semibold leading-none tabular-nums text-white">
                {newest.safetyStars}
              </span>
              <RatingStars stars={newest.safetyStars} className="w-3.5 h-3.5" />
            </span>
          ) : (
            <span className="mt-1 block text-sm text-zinc-500">{t('Not rated yet')}</span>
          )}
        </span>
        <span className="px-4 py-3">
          <span className="block text-xs text-zinc-400">{t('Recalls in Canada')}</span>
          <span className="mt-1 block text-2xl font-semibold leading-none tabular-nums text-white">
            {newest.recalls != null ? fmtNumber(newest.recalls) : '—'}
          </span>
        </span>
        <span className="col-span-2 px-4 py-3 border-t border-zinc-800">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-zinc-400">{t('Owner complaints')}</span>
            <span className="text-2xl font-semibold leading-none tabular-nums text-white">
              {newest.complaints != null ? <CountUp value={newest.complaints} /> : '—'}
            </span>
          </span>
        </span>
      </span>
    </Link>
  );
}
