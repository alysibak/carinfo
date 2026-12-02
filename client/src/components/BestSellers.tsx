import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/api';
import type { BestSellers as BestSellerList } from '../types/car.types';
import { rangeKm } from '../utils/efficiency';
import { carPhotoSources } from '../utils/carImages';
import BodyTypeIllustration from './BodyTypeIllustration';
import CountUp from './CountUp';
import { t } from '../i18n';

type BestSeller = BestSellerList['models'][number];

/** One request a page load, shared by the board and the home page's featured car. */
let request: Promise<BestSellerList> | null = null;
export function loadBestSellers(): Promise<BestSellerList> {
  request ??= api.getBestSellers().catch((error: unknown) => {
    request = null;
    throw error;
  });
  return request;
}

/** The model's newest year on file, a figure each: "from 5.5 L/100 km", "NHTSA 5/5". */
function newestFacts(newest: BestSeller['newest']): string[] {
  return [
    t('{year} model', { year: newest.year }),
    newest.combinedMpg
      ? `from ${(235.215 / newest.combinedMpg).toFixed(1)} L/100 km`
      : newest.rangeMiles
        ? `up to ${rangeKm(newest.rangeMiles)} km range`
        : null,
    newest.safetyStars ? `NHTSA ${newest.safetyStars}/5` : null,
  ].filter((fact): fact is string => !!fact);
}

/** One place on the board: rank, the car, its sales as a bar against the leader's. */
function Row({ model, leader, index }: { model: BestSeller; leader: number; index: number }) {
  // The small copy first, then none (a network that blocks Wikimedia): the car's shape instead.
  const sources = carPhotoSources(model.photo).slice().reverse();
  const [attempt, setAttempt] = useState(0);
  const photo = sources[attempt];
  const share = leader > 0 ? model.sold / leader : 0;

  return (
    <li className="min-w-0 border-b border-zinc-800">
      <Link
        to={model.path}
        className="group grid grid-cols-[2.25rem_4.75rem_minmax(0,1fr)] sm:grid-cols-[2.75rem_6.5rem_minmax(0,1fr)] items-center gap-3 sm:gap-4 py-3 sm:py-3.5 transition-colors hover:bg-zinc-950 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
      >
        <span className="text-[1.6rem] sm:text-[2rem] font-bold leading-none tabular-nums tracking-[-0.04em] text-zinc-600 group-hover:text-white transition-colors">
          {model.rank}
        </span>
        <span className="relative block aspect-[16/10] overflow-hidden bg-zinc-900">
          {photo ? (
            <img
              src={photo}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              title={t('Photo: {credit}', { credit: model.photo?.credit ?? '' })}
              onError={() => setAttempt((n) => n + 1)}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
            />
          ) : (
            <BodyTypeIllustration
              bodyType={model.newest.bodyStyles[0] ?? 'suv'}
              className="absolute inset-1.5 h-[calc(100%-0.75rem)] w-[calc(100%-0.75rem)] opacity-60"
            />
          )}
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-[15px] sm:text-base font-semibold text-white truncate">
              {model.sales}
            </span>
            <span className="shrink-0 text-sm tabular-nums text-zinc-200">
              <CountUp value={model.sold} />
              <span className="text-zinc-500"> {t('sold')}</span>
            </span>
          </span>
          {/* Its sales against the leader's: a bar that fills as it comes into view. */}
          <span aria-hidden className="mt-2 block h-1.5 bg-zinc-900 overflow-hidden">
            <span
              className="block h-full bg-accent origin-left meter-fill-animated motion-reduce:animate-none"
              style={{ width: `${Math.max(2, share * 100)}%`, animationDelay: `${index * 70}ms` }}
            />
          </span>
          <span className="mt-1.5 block text-xs text-zinc-500 truncate">
            {newestFacts(model.newest).join(' · ')}
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Canada's ten best sellers of the year as a leaderboard: the rank, the car,
 * its sales as a bar against the leader's, the newest year's figures; each
 * opening its model's page, where most shoppers start. Sales are as The Car
 * Guide counted them; the figures are the newest year on file.
 */
export default function BestSellers({
  headingLevel = 'h2',
}: {
  /** h1 where it heads the page. */
  headingLevel?: 'h1' | 'h2';
}) {
  const [data, setData] = useState<BestSellerList | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadBestSellers()
      .then((list) => {
        if (active) setData(list);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (failed) return null;
  const Heading = headingLevel;
  const leader = data?.models[0]?.sold ?? 0;
  // Every photographer named once, under the board (the photos are CC BY-SA).
  const credits = [
    ...new Set((data?.models ?? []).map((m) => m.photo?.credit).filter((c): c is string => !!c)),
  ];

  return (
    <section aria-labelledby="best-sellers" className="@container">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-4">
        <Heading id="best-sellers" className="section-title">
          {t('Canada’s best sellers')}
        </Heading>
        {data && (
          <p className="text-xs text-zinc-500">
            {t('New vehicles sold in {year}, as counted by', { year: data.year })}{' '}
            <a
              href={data.source.url}
              target="_blank"
              rel="noreferrer"
              className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
            >
              {data.source.name}
            </a>
          </p>
        )}
      </div>
      {/* One column on a phone; two of five on a wide screen, first to fifth on the left. */}
      <ol className="grid grid-cols-1 @3xl:grid-cols-2 @3xl:grid-flow-col @3xl:grid-rows-5 gap-x-10 border-t border-zinc-800">
        {data
          ? data.models.map((model, index) => (
              <Row key={model.path} model={model} leader={leader} index={index} />
            ))
          : Array.from({ length: 10 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="h-[4.5rem] sm:h-20 border-b border-zinc-900 animate-pulse motion-reduce:animate-none"
              />
            ))}
      </ol>
      {credits.length > 0 && (
        <p className="mt-3 text-xs text-zinc-600 leading-relaxed">
          {t('Photos from Wikimedia Commons: {credits}.', { credits: credits.join('; ') })}
        </p>
      )}
    </section>
  );
}
