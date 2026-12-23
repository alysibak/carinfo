import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/recordsApi';
import type { AvoidIndexModel, YearsToAvoidIndex } from '@carinfo/types/years-to-avoid.types';
import { PageHeader } from '../components/PageHeader';
import { LoadFailed } from '../components/ui';
import { usePageMeta } from '../utils/pageMeta';
import { t, tp } from '../i18n';
import { fmtDate, fmtNumber } from '../i18n/format';

/** Letters only, no accents or spaces: "Mercedes-Benz" matches "mercedes benz". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

/** A model's row: its name, its years to avoid, its best years. */
function ModelRow({ model }: { model: AvoidIndexModel }) {
  return (
    <li className="grid grid-cols-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] gap-x-6 gap-y-1 py-3 border-t border-zinc-800">
      <Link
        to={model.page}
        className="text-[15px] font-semibold text-white hover:underline underline-offset-4"
      >
        {model.name}
      </Link>
      <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="text-zinc-400">
          {model.avoid.length ? (
            <>
              {t('Avoid')}{' '}
              <span className="font-semibold tabular-nums text-amber-300">
                {model.avoid.map((row) => row.year).join(', ')}
              </span>
            </>
          ) : (
            t('No year to avoid')
          )}
        </span>
        {model.best.length > 0 && (
          <span className="text-zinc-400">
            {t('Best')}{' '}
            <span className="font-semibold tabular-nums text-accent">{model.best.join(', ')}</span>
          </span>
        )}
      </span>
    </li>
  );
}

/**
 * Every model's years to avoid and best years, by make, with a box to find
 * one; first, the worst years on record, each against its own model's other
 * years. From NHTSA's owner complaints and recalls in Canada.
 */
export default function YearsToAvoid() {
  const [index, setIndex] = useState<YearsToAvoidIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');

  usePageMeta(
    t('Years to avoid'),
    t(
      'Every model’s years with the most owner complaints against its other years, and its best years to buy, from NHTSA’s complaints and recalls in Canada.',
    ),
  );

  useEffect(() => {
    const controller = new AbortController();
    api
      .getYearsToAvoid({ signal: controller.signal })
      .then(setIndex)
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);

  const makes = useMemo(() => {
    const wanted = plain(query);
    const groups = new Map<string, AvoidIndexModel[]>();
    for (const model of index?.models ?? []) {
      if (wanted && !plain(`${model.make} ${model.name}`).includes(wanted)) continue;
      groups.set(model.make, [...(groups.get(model.make) ?? []), model]);
    }
    return [...groups];
  }, [index, query]);
  const shown = makes.reduce((sum, [, models]) => sum + models.length, 0);

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader
        title={t('Years to avoid')}
        subtitle={t(
          'Each model’s years with the most owner complaints to NHTSA against its own other years, and its best years to buy. A model is never weighed against another: they sold in different numbers.',
        )}
      />

      {failed ? (
        <LoadFailed
          message={t('Could not load the records.')}
          onRetry={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !index ? (
        <div aria-hidden className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-12 border-t border-zinc-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="max-w-4xl">
          {index.worst.length > 0 && (
            <section aria-labelledby="worst-years" className="mb-12">
              <h2 id="worst-years" className="block-title">
                {t('The worst years on record')}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                {t('Each against a typical year of its own model.')}
              </p>
              <ol className="mt-3 border-b border-zinc-800">
                {index.worst.map((row) => (
                  <li key={row.page} className="border-t border-zinc-800">
                    <Link
                      to={row.page}
                      className="grid grid-cols-[4.5rem_minmax(0,1fr)] sm:grid-cols-[5.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4 py-3 hover:bg-zinc-950"
                    >
                      <span className="text-xl font-bold tabular-nums text-amber-300">
                        {t('{times}×', { times: fmtNumber(row.times) })}
                      </span>
                      <span className="min-w-0 text-[15px] font-semibold text-white">
                        {row.year} {row.make} {row.name}
                      </span>
                      <span className="col-start-2 sm:col-start-auto text-sm tabular-nums text-zinc-400">
                        {tp(row.complaints, '{count} complaint', '{count} complaints', {
                          count: fmtNumber(row.complaints),
                        })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="every-model">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="every-model" className="block-title">
                {t('Every model')}
              </h2>
              <label className="flex flex-col gap-1 text-[13px] text-zinc-400 w-full sm:w-72">
                {t('Find a model')}
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('Civic, F-150, RAV4…')}
                  className="min-h-[44px] bg-zinc-950 border border-zinc-700 px-3 text-[15px] text-white placeholder:text-zinc-600"
                />
              </label>
            </div>
            <p className="mt-2 text-sm text-zinc-500" role="status">
              {tp(shown, '{count} model', '{count} models', { count: fmtNumber(shown) })}
            </p>
            {makes.map(([make, models]) => (
              <div key={make} className="mt-6">
                <h3 className="text-[13px] font-semibold text-zinc-300">{make}</h3>
                <ul className="mt-1 border-b border-zinc-800">
                  {models.map((model) => (
                    <ModelRow key={model.page} model={model} />
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <p className="mt-10 text-xs text-zinc-500 leading-relaxed">
            {t(
              'A year to avoid drew at least twice its model’s typical count of owner complaints, and at least 20; the last three model years are too new to judge.',
            )}
            {index.asOf ? ` ${t('Records as of {date}.', { date: fmtDate(index.asOf) })}` : ''}{' '}
            <Link
              to="/methodology#reading-the-records"
              className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
            >
              {t('How this is worked out')}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
