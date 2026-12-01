import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/api';
import type { BestSellers as BestSellerList } from '../types/car.types';
import { rangeKm } from '../utils/efficiency';
import { carPhotoSources } from '../utils/carImages';
import BodyTypeIllustration from './BodyTypeIllustration';
import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';

type BestSeller = BestSellerList['models'][number];

/** One request a page load, shared by the home page's photo and the list. */
let request: Promise<BestSellerList> | null = null;

export function useBestSellers(): { data: BestSellerList | null; failed: boolean } {
  const [state, setState] = useState<{ data: BestSellerList | null; failed: boolean }>({
    data: null,
    failed: false,
  });
  useEffect(() => {
    let active = true;
    request ??= api.getBestSellers();
    request
      .then((data) => {
        if (active) setState({ data, failed: false });
      })
      .catch(() => {
        request = null;
        if (active) setState({ data: null, failed: true });
      });
    return () => {
      active = false;
    };
  }, []);
  return state;
}

/** The newest year's thriftiest figure: "9.8 L/100 km", or an electric's range. */
function fuelFigure(newest: BestSeller['newest']): string | null {
  if (newest.combinedMpg) return `${(235.215 / newest.combinedMpg).toFixed(1)} L/100 km`;
  if (newest.rangeMiles) return t('{km} km range', { km: fmtNumber(rangeKm(newest.rangeMiles)) });
  return null;
}

/**
 * A photo's copies, the larger first; the next tried when one fails (a photo
 * under 960 px has no larger copy), none left meaning the drawing instead.
 */
export function usePhotoFallback(sources: string[]): [string | undefined, () => void] {
  const [attempt, setAttempt] = useState(0);
  return [sources[attempt], () => setAttempt((n) => n + 1)];
}

function BestSellerCard({ model }: { model: BestSeller }) {
  const [photo, onPhotoError] = usePhotoFallback(carPhotoSources(model.photo));
  const fuel = fuelFigure(model.newest);
  return (
    <Link
      to={model.path}
      className="group flex h-full flex-col focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-black"
    >
      {/* The car first, its rank on the corner like a race number. */}
      <span className="relative block aspect-[4/3] overflow-hidden bg-zinc-950">
        {photo ? (
          <>
            <img
              src={photo}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={onPhotoError}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
            />
            {/* The photos are CC BY-SA: their authors named on them. */}
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-2.5 pt-6 pb-1.5 text-right text-[11px] leading-tight text-zinc-300 line-clamp-1"
            >
              {t('Photo: {credit}', { credit: model.photo?.credit ?? '' })}
            </span>
          </>
        ) : (
          <BodyTypeIllustration
            bodyType={model.newest.bodyStyles[0] ?? 'suv'}
            className="absolute inset-x-8 inset-y-0 h-full w-[calc(100%-4rem)] opacity-60"
          />
        )}
        <span className="absolute left-0 top-0 min-w-9 bg-black px-2.5 py-1.5 text-center text-sm font-semibold tabular-nums text-white">
          {model.rank}
        </span>
      </span>

      <span className="flex flex-1 flex-col pt-4">
        <h3 className="text-[17px] font-semibold leading-snug text-white group-hover:underline underline-offset-4 decoration-zinc-500">
          {model.sales}
        </h3>
        <p className="mt-0.5 text-sm text-zinc-400 tabular-nums">
          {t('{count} sold', { count: fmtNumber(model.sold) })}
        </p>
        {(fuel || model.newest.safetyStars) && (
          <dl className="mt-4 grid grid-cols-2 gap-x-4 border-t border-zinc-800 pt-3">
            {fuel && (
              <div className="min-w-0">
                <dt className="text-xs text-zinc-500">
                  {t('{year} model', { year: model.newest.year })}
                </dt>
                <dd className="mt-0.5 text-sm text-white tabular-nums whitespace-nowrap">{fuel}</dd>
              </div>
            )}
            {model.newest.safetyStars ? (
              <div className="min-w-0">
                <dt className="text-xs text-zinc-500">{t('Crash rating')}</dt>
                <dd className="mt-0.5 text-sm text-white tabular-nums whitespace-nowrap">
                  {t('{stars} of 5 stars', { stars: model.newest.safetyStars })}
                </dd>
              </div>
            ) : null}
          </dl>
        )}
      </span>
    </Link>
  );
}

/**
 * Canada's ten best sellers of the year, by units sold, each opening its
 * model's page: where most shoppers start. Sales are as The Car Guide counted
 * them; the figures beneath are the newest year on file, from the records.
 */
export default function BestSellers({
  headingLevel = 'h2',
}: {
  /** h1 where it heads the page. */
  headingLevel?: 'h1' | 'h2';
}) {
  const { data, failed } = useBestSellers();
  if (failed) return null;
  const Heading = headingLevel;

  return (
    <section aria-labelledby="best-sellers" className="@container">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 mb-6 md:mb-8">
        <Heading id="best-sellers" className="section-title">
          {t('Canada’s best sellers')}
        </Heading>
        {data && (
          <p className="text-sm text-zinc-400">
            {t('New vehicles sold in {year}, as counted by', { year: data.year })}{' '}
            <a
              href={data.source.url}
              target="_blank"
              rel="noreferrer"
              className="text-white underline underline-offset-4 decoration-zinc-600 hover:decoration-white"
            >
              {data.source.name}
            </a>
          </p>
        )}
      </div>
      {/* A row to swipe on a phone, five across on a wide screen. */}
      <ol className="-mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 flex sm:grid sm:grid-cols-2 @2xl:grid-cols-3 @5xl:grid-cols-5 gap-x-4 gap-y-10 overflow-x-auto sm:overflow-visible snap-x snap-mandatory sm:snap-none overscroll-x-contain pb-2 sm:pb-0">
        {data
          ? data.models.map((model) => (
              <li key={model.path} className="snap-start shrink-0 w-[78%] sm:w-auto">
                <BestSellerCard model={model} />
              </li>
            ))
          : Array.from({ length: 10 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="snap-start shrink-0 w-[78%] sm:w-auto aspect-[4/3] bg-zinc-950 animate-pulse motion-reduce:animate-none"
              />
            ))}
      </ol>
    </section>
  );
}
