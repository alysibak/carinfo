import { Fragment, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import * as api from '../services/api';
import type { VehicleModelSummary } from '../types/vehicle.types';
import Breadcrumbs from '../components/Breadcrumbs';
import VehicleSources from '../components/VehicleSources';
import { MakerAbout } from '../components/VehicleAbout';
import { ErrorState } from '../components/ui';
import { LoadingScreen } from '../components/LoadingScreen';
import { useFetched } from '../hooks/useFetched';
import { KIND_COPY, modelName, yearSpan } from '../utils/vehicleKinds';
import { usePageMeta, useNoIndex } from '../utils/pageMeta';
import { fmtNumber } from '../i18n/format';
import { msg, t, tp } from '../i18n';

type Order = 'az' | 'newest' | 'recalls';
const ORDERS: Array<{ id: Order; label: string }> = [
  { id: 'az', label: msg('A to Z') },
  { id: 'newest', label: msg('Newest first') },
  { id: 'recalls', label: msg('Most recalls') },
];

const SORTS: Record<Order, (a: VehicleModelSummary, b: VehicleModelSummary) => number> = {
  az: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
  newest: (a, b) => b.last - a.last || b.first - a.first || a.name.localeCompare(b.name),
  recalls: (a, b) => b.recalls - a.recalls || b.last - a.last || a.name.localeCompare(b.name),
};

const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** An engine's size as EPA certified it: "599 cc", or "649–675 cc" across versions. */
const ccText = ([low, high]: [number, number]) =>
  low === high ? `${fmtNumber(low)} cc` : `${fmtNumber(low)}–${fmtNumber(high)} cc`;

function MissingMake({ kind }: { kind: VehicleKindSlug }) {
  useNoIndex();
  return (
    <ErrorState
      title={t('Make not found')}
      message={t('No make by that name is on file.')}
      backTo={`/${kind}`}
      backLabel={t(KIND_COPY[kind].title)}
    />
  );
}

/**
 * A make's models of a kind, by most recalls, latest recall or name, with a
 * filter for a long list (Forest River has hundreds).
 */
export default function VehicleMake({ kind }: { kind: VehicleKindSlug }) {
  const { make = '' } = useParams<{ make: string }>();
  const copy = KIND_COPY[kind];
  const {
    data: page,
    status,
    retry,
  } = useFetched(`${kind}/${make}`, () => api.getVehicleMake(kind, make));
  const [order, setOrder] = useState<Order>('az');
  const [filter, setFilter] = useState('');

  const title = page ? t(copy.ofMake, { make: page.name }) : undefined;
  const first = page ? Math.min(...page.models.map((m) => m.first)) : 0;
  const last = page ? Math.max(...page.models.map((m) => m.last)) : 0;
  usePageMeta(
    title ? t('{title}: every model', { title }) : undefined,
    page
      ? t(
          '{count} models from {first} to {last}: what each is, what owners report and its recalls in Canada.',
          {
            count: fmtNumber(page.models.length),
            first,
            last,
          },
        )
      : undefined,
  );

  // The models with something on file first; those EPA lists and no more, folded
  // under them. A search goes through both.
  const { shown, more } = useMemo(() => {
    const wanted = fold(filter);
    const found = (page?.models ?? [])
      .filter(
        (model) =>
          !wanted ||
          fold(model.name).includes(wanted) ||
          (model.aka ?? []).some((code) => fold(code).includes(wanted)),
      )
      .sort(SORTS[order]);
    const main = found.filter((model) => !model.epaOnly);
    if (wanted || !main.length) return { shown: found, more: [] as VehicleModelSummary[] };
    return { shown: main, more: found.filter((model) => model.epaOnly) };
  }, [page, filter, order]);

  // A photo column where many of the models have a photo (a third, and three at
  // least); a few photos among many rows made the rest look like broken images.
  const thumbs = shown.filter((model) => model.thumb).length;
  const withThumbs = thumbs >= 3 && thumbs >= shown.length / 3;

  if (status === 'loading') return <LoadingScreen label={t('Loading')} />;
  if (status === 'missing') return <MissingMake kind={kind} />;
  if (status === 'error' || !page) {
    return (
      <ErrorState
        title={t('Could not load this page')}
        message={t('Check your connection and try again.')}
        onRetry={retry}
        backTo={`/${kind}`}
        backLabel={t(copy.title)}
      />
    );
  }

  return (
    <div className="bg-black text-white pb-12">
      <div className="page-wrap pt-6 sm:pt-8">
        <Breadcrumbs
          className="mb-2"
          items={[
            { label: t('Recall check'), to: '/vehicles' },
            { label: t(copy.title), to: `/${kind}` },
            { label: page.name },
          ]}
        />
        <h1 className="page-title">{title}</h1>
        <p className="mt-2 text-sm text-zinc-400 tabular-nums">
          {[
            tp(page.models.length, '{count} model on file', '{count} models on file', {
              count: fmtNumber(page.models.length),
            }),
            yearSpan(first, last),
          ].join(' · ')}
        </p>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-6">
          {page.models.length > 8 && (
            <div className="sm:w-72">
              <label htmlFor="make-filter" className="field-label">
                {t('Filter models')}
              </label>
              <input
                id="make-filter"
                type="search"
                autoComplete="off"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={t('Name or code')}
                className="mt-1.5 block w-full h-11 bg-black border border-zinc-700 focus:border-zinc-300 px-3 text-base text-white placeholder:text-zinc-500 focus:outline-hidden rounded-none transition-colors"
              />
            </div>
          )}
          {page.models.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('Order')}>
              {ORDERS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={order === o.id}
                  onClick={() => setOrder(o.id)}
                  className={`chip ${order === o.id ? 'chip-on' : ''}`}
                >
                  {t(o.label)}
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="sr-only" role="status">
          {filter ? tp(shown.length, '{count} model shown', '{count} models shown') : ''}
        </p>
        {shown.length === 0 ? (
          <p className="mt-8 text-sm text-zinc-400">{t('No model of this make by that name.')}</p>
        ) : (
          <ul className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 border-t border-zinc-900">
            {shown.map((model) => (
              <li key={model.path} className="border-b border-zinc-900">
                <Link
                  to={model.path}
                  className="group flex items-center justify-between gap-3 py-3 min-h-[56px]"
                >
                  {withThumbs && (
                    <span className="shrink-0 w-16 h-12 overflow-hidden" aria-hidden>
                      {model.thumb && (
                        <img
                          src={model.thumb}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.hidden = true;
                          }}
                          className="w-full h-full object-cover bg-zinc-900"
                        />
                      )}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] text-zinc-100 group-hover:text-white">
                      {modelName(model.name)}
                    </span>
                    <span className="block text-xs text-zinc-500 tabular-nums mt-0.5">
                      {[
                        model.cc ? <span className="text-zinc-300">{ccText(model.cc)}</span> : null,
                        model.complaints
                          ? tp(model.complaints, '{count} complaint', '{count} complaints', {
                              count: fmtNumber(model.complaints),
                            })
                          : null,
                        model.recalls
                          ? tp(model.recalls, '{count} recall', '{count} recalls')
                          : null,
                      ]
                        .filter(Boolean)
                        .map((part, i) => (
                          <Fragment key={i}>
                            {i > 0 && ' · '}
                            {part}
                          </Fragment>
                        ))}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm text-zinc-300 tabular-nums">
                    {yearSpan(model.first, model.last)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {more.length > 0 && (
          <details className="mt-8 group/more">
            <summary className="flex items-center justify-between gap-3 min-h-[48px] cursor-pointer border-t border-b border-zinc-900 text-[15px] text-zinc-300 hover:text-white">
              <span>
                {tp(
                  more.length,
                  '{count} more model EPA certified',
                  '{count} more models EPA certified',
                  { count: fmtNumber(more.length) },
                )}
                <span className="block text-xs text-zinc-500">
                  {t('Engine size and years only, as EPA lists them')}
                </span>
              </span>
              <span
                aria-hidden
                className="text-zinc-500 group-open/more:rotate-180 transition-transform"
              >
                ▾
              </span>
            </summary>
            <ul className="mt-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6">
              {more.map((model) => (
                <li key={model.path} className="min-w-0 border-b border-zinc-900">
                  <Link
                    to={model.path}
                    className="flex items-baseline justify-between gap-2 py-2.5 min-h-[44px] text-sm text-zinc-300 hover:text-white"
                  >
                    <span className="truncate">{modelName(model.name)}</span>
                    <span className="shrink-0 text-xs text-zinc-500 tabular-nums">
                      {model.cc ? `${ccText(model.cc)} · ` : ''}
                      {yearSpan(model.first, model.last)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {/* Who makes them, after the models: the list is what the page is for. */}
        {page.maker && (
          <MakerAbout maker={page.maker} make={page.name} className="mt-12 max-w-3xl" />
        )}

        <VehicleSources complaints={kind !== 'car-seats' && kind !== 'tires'} className="mt-10" />
      </div>
    </div>
  );
}
