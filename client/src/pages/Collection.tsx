import { useParams, Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import * as api from '../services/api';
import type { CarSpecs } from '../types/car.types';
import { calculateCollectionScore, dedupeByModel } from '../utils/collectionCuration';
import { COLLECTIONS } from '../config/collections';
import { formatPowerForCard, formatPriceShort } from '../utils/dataValue';
import { rankedFigure } from '../utils/rankedFigure';
import { efficiencyOf } from '../utils/efficiency';
import { bodyStyleLabel } from '../utils/bodyStyleLabel';
import { displayModelLabel } from '../utils/trimLabel';
import { searchQueryToParams } from '../utils/searchParams';
import { differentiateCars } from '../utils/differentiateCars';
import { ErrorState, LoadingScreen } from '../components/ui';
import ToolPageHeader from '../components/ToolPageHeader';
import PageShell, { PageBody } from '../components/PageShell';
import { usePageMeta } from '../utils/pageMeta';
import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';

/**
 * Curated shortlist page — ranked picks + exit to Search.
 * Not an endless card catalog.
 */
export default function Collection() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const collection = collectionId ? COLLECTIONS[collectionId] : null;

  const [cars, setCars] = useState<CarSpecs[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [totalMatching, setTotalMatching] = useState(0);

  usePageMeta(
    collection ? t(collection.title) : t('Collection'),
    collection ? t(collection.description) : t('A shortlist of cars, from the public records.'),
  );

  const rankBy = collection?.display?.rankBy ?? 'best-value';
  const shortlistSize = collection?.display?.shortlistSize ?? 12;
  const scoreFn = useMemo(() => (car: CarSpecs) => calculateCollectionScore(car, rankBy), [rankBy]);

  useEffect(() => {
    if (!collection) return;
    let active = true;
    setLoading(true);
    setLoadError(null);

    (async () => {
      try {
        const results = await api.searchCars({
          ...collection.query,
          limit: 200,
          offset: 0,
          collapseByModel: true,
        });
        if (!active) return;
        setTotalMatching(results.total);
        const ranked = dedupeByModel(results.results, scoreFn).sort(
          (a, b) => scoreFn(b) - scoreFn(a),
        );
        setCars(ranked.slice(0, shortlistSize));
      } catch {
        if (!active) return;
        setCars([]);
        setLoadError(t('Could not load this shortlist. Check your connection and try again.'));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [collectionId, collection, scoreFn, shortlistSize, attempt]);

  // Hooks must run in the same order on every render, so this sits above the
  // early returns below rather than next to the JSX that consumes it.
  const shortlistDiff = useMemo(() => differentiateCars(cars), [cars]);

  if (!collection) {
    return (
      <ErrorState
        title={t('Shortlist not found')}
        message={t('No shortlist goes by that address. It may have been renamed.')}
        backTo="/browse#shortlists"
        backLabel={t('See all shortlists')}
      />
    );
  }

  if (loading) {
    return <LoadingScreen label={t('Building shortlist')} />;
  }

  if (loadError) {
    return (
      <ErrorState
        title={t('Shortlist unavailable')}
        message={loadError}
        onRetry={() => setAttempt((n) => n + 1)}
        backTo="/browse#shortlists"
        backLabel={t('See all shortlists')}
      />
    );
  }

  const searchHref = `/search?${searchQueryToParams(
    {
      ...collection.query,
      collapseByModel: true,
    },
    1,
  ).toString()}`;

  const moreInSearch = Math.max(0, totalMatching - cars.length);

  return (
    <PageShell>
      <ToolPageHeader
        backTo="/"
        backLabel={t('Home')}
        title={t(collection.title)}
        subtitle={t(collection.subtitle)}
      />

      <PageBody>
        <p className="text-sm text-zinc-400 mb-2 max-w-xl leading-relaxed">
          {t(collection.description)}
        </p>
        <p className="text-xs text-zinc-500 mb-8">
          {t('{count} ranked picks', { count: cars.length })}
          {moreInSearch > 0
            ? t(' · {count}+ more in Search', { count: fmtNumber(moreInSearch) })
            : ''}
          {t(' · one trim per model')}
        </p>

        {shortlistDiff.axes.length > 0 && (
          <div className="mb-6 pb-5 border-b border-zinc-800">
            <p className="text-xs text-zinc-500 mb-2">{t('How the top picks differ')}</p>
            <ul className="space-y-2">
              {shortlistDiff.axes.map((axis) => (
                <li key={axis} className="text-base text-zinc-200 leading-snug">
                  {axis}
                </li>
              ))}
            </ul>
          </div>
        )}

        {cars.length === 0 ? (
          <div className="py-16 border-t border-zinc-900">
            <p className="text-base text-zinc-300 mb-3">{t('Nothing matched this shortlist.')}</p>
            <Link
              to={searchHref}
              className="text-xs text-zinc-400 underline underline-offset-4 hover:text-white"
            >
              {t('Open filters in Search')}
            </Link>
          </div>
        ) : (
          <>
            <ol className="border-t border-zinc-800">
              {cars.map((car, i) => {
                const efficiency = efficiencyOf(car);
                const price = formatPriceShort(car.price?.msrp, false);
                const power = formatPowerForCard(car.engine.horsepower);
                const figure = rankedFigure(car, collection.display?.rankBy);
                return (
                  <li key={car.id} className="border-b border-zinc-900">
                    <Link
                      to={`/car/${car.id}`}
                      className="flex items-start sm:items-center gap-3 sm:gap-4 py-3.5 -mx-2 px-2 group hover:bg-zinc-950 transition-colors"
                    >
                      <span className="w-7 shrink-0 text-xs tabular-nums text-zinc-500 pt-0.5">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm sm:text-base font-semibold text-white group-hover:underline underline-offset-4 decoration-zinc-500 tracking-tight line-clamp-2">
                          {car.year} {car.make} {displayModelLabel(car)}
                        </p>
                        {shortlistDiff.byCarId[car.id]?.edge && (
                          <p className="text-sm sm:text-base text-zinc-100 font-medium mt-1.5 leading-snug">
                            {shortlistDiff.byCarId[car.id].edge}
                          </p>
                        )}
                        <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                          {[
                            power === 'Not on file' ? null : power,
                            efficiency?.text,
                            bodyStyleLabel(car.bodyStyle),
                            price === 'Not on file' ? null : t('est. value ~{price}', { price }),
                          ]
                            .filter((part) => part && part !== figure)
                            .join(' · ')}
                        </p>
                      </div>
                      {/* The record the list ranks on, where the estimated price was. */}
                      {figure && (
                        <span className="shrink-0 text-sm tabular-nums text-zinc-200">
                          {figure}
                        </span>
                      )}
                      <span className="shrink-0 text-zinc-600 group-hover:text-white text-sm">
                        →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
              <Link
                to={searchHref}
                className="text-xs text-white border border-zinc-600 px-4 py-2.5 hover:border-white text-center sm:text-left"
              >
                {moreInSearch > 0
                  ? t('Browse all {count} in Search', { count: fmtNumber(totalMatching) })
                  : t('Open in Search')}
              </Link>
              <Link
                to="/browse"
                className="inline-block py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                {t('Other shortlists and ways to start')}
              </Link>
            </div>
          </>
        )}
      </PageBody>
    </PageShell>
  );
}
