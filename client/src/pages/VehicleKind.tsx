import { Link } from 'react-router-dom';
import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import * as api from '../services/api';
import Breadcrumbs from '../components/Breadcrumbs';
import VehicleSearch from '../components/VehicleSearch';
import VehicleSources from '../components/VehicleSources';
import RecentRecalls from '../components/RecentRecalls';
import { ErrorState } from '../components/ui';
import { useFetched } from '../hooks/useFetched';
import { KIND_COPY, yearSpan } from '../utils/vehicleKinds';
import { usePageMeta } from '../utils/pageMeta';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

/** The makes with the most recalls, shown first as tiles. */
const LEADING = 8;

/**
 * A kind's makes: those with the most recalls first, then every make A to
 * Z, each with its models and recalls; and a search of the kind's models.
 */
export default function VehicleKind({ kind }: { kind: VehicleKindSlug }) {
  const copy = KIND_COPY[kind];
  const { data: page, status, retry } = useFetched(kind, () => api.getVehicleKind(kind));
  const models = page?.makes.reduce((n, make) => n + make.models, 0) ?? 0;
  usePageMeta(
    t('{kind}: recalls in Canada by make and model', { kind: t(copy.title) }),
    page
      ? t('{recalls} recalls in Canada for {models} models from {makes} makes, year by year.', {
          recalls: fmtNumber(page.recalls),
          models: fmtNumber(models),
          makes: fmtNumber(page.makes.length),
        })
      : undefined,
  );

  if (status === 'error' || status === 'missing') {
    return (
      <ErrorState
        title={t('Could not load this page')}
        message={t('Check your connection and try again.')}
        onRetry={retry}
        backTo="/vehicles"
        backLabel={t('Recall check')}
      />
    );
  }

  const leading = page
    ? [...page.makes].sort((a, b) => b.models - a.models || a.name.localeCompare(b.name))
    : [];

  return (
    <div className="bg-black text-white pb-12">
      <div className="page-wrap pt-6 sm:pt-8">
        <Breadcrumbs
          className="mb-2"
          items={[{ label: t('Recall check'), to: '/vehicles' }, { label: t(copy.title) }]}
        />
        <h1 className="page-title">{t(copy.title)}</h1>
        <p className="mt-2 text-sm text-zinc-400 max-w-2xl">
          {t(copy.blurb)}
          {page && (
            <>
              {'. '}
              <span className="tabular-nums">
                {t('{recalls} recalls in Canada for {models} models from {makes} makes.', {
                  recalls: fmtNumber(page.recalls),
                  models: fmtNumber(models),
                  makes: fmtNumber(page.makes.length),
                })}
              </span>
            </>
          )}
        </p>

        {kind === 'car-seats' && (
          <p className="mt-4 text-sm">
            <Link
              to="/car-seat-check"
              className="text-zinc-200 hover:text-white underline underline-offset-4 decoration-zinc-600"
            >
              {t('Check your seat from a photo of its label: recalls and expiry')}
            </Link>
          </p>
        )}

        <div className="mt-6 max-w-xl">
          <VehicleSearch
            kind={kind}
            label={t('Search {kind}', { kind: t(copy.title).toLowerCase() })}
            placeholder={t('e.g. {examples}', { examples: t(copy.example) })}
          />
        </div>

        {!page && (
          <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-2" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-[62px] border border-zinc-900 bg-zinc-950 animate-pulse" />
            ))}
          </div>
        )}

        {page && (
          <>
            <section className="mt-10" aria-labelledby="kind-leading">
              <h2 id="kind-leading" className="eyebrow mb-3">
                {t('Most models on file')}
              </h2>
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {leading.slice(0, LEADING).map((make) => (
                  <li key={make.path}>
                    <Link to={make.path} className="choice-tile h-full">
                      <span className="min-w-0">
                        <span className="block text-[15px] text-white">{make.name}</span>
                        <span className="block text-xs text-zinc-400 mt-0.5 tabular-nums">
                          {tp(make.models, '{count} model', '{count} models')}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="mt-10" aria-labelledby="kind-all">
              <h2 id="kind-all" className="eyebrow mb-3">
                {tp(page.makes.length, '{count} make, A to Z', 'All {count} makes, A to Z')}
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 border-t border-zinc-900">
                {page.makes.map((make) => (
                  <li key={make.path} className="border-b border-zinc-900">
                    <Link
                      to={make.path}
                      className="flex items-baseline justify-between gap-3 py-3 min-h-[44px] text-[15px] text-zinc-200 hover:text-white"
                    >
                      <span className="min-w-0 truncate">{make.name}</span>
                      <span className="text-xs text-zinc-500 tabular-nums shrink-0">
                        {yearSpan(make.first, make.last)}
                        {' · '}
                        {tp(make.models, '{count} model', '{count} models')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {page.latest && <RecentRecalls recalls={page.latest} className="mt-10" />}

            <VehicleSources
              newest={page.newest}
              complaints={kind !== 'car-seats' && kind !== 'tires'}
              className="mt-10"
            />
          </>
        )}
      </div>
    </div>
  );
}
