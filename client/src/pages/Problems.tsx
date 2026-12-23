import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import * as api from '../services/recordsApi';
import type { ProblemAreaSummary, ProblemRanking } from '@carinfo/types/problems.types';
import { PROBLEM_AREAS, problemArea } from '@carinfo/shared/problem-areas';
import { BODY_TYPES } from '../config/browseTaxonomy';
import { PageHeader } from '../components/PageHeader';
import { LoadFailed } from '../components/ui';
import { usePageMeta } from '../utils/pageMeta';
import { SWIPE_ROW, useChosenInView } from '../utils/swipeRow';
import { msg, t } from '../i18n';
import { fmtNumber } from '../i18n/format';

/** The problem areas' names, for the translations. */
const AREA_LABELS: Record<string, string> = {
  transmission: msg('Transmission and drivetrain'),
  engine: msg('Engine'),
  electrical: msg('Electrical system'),
  'fuel-system': msg('Fuel system'),
  'air-bags': msg('Airbags'),
  brakes: msg('Brakes'),
  steering: msg('Steering'),
  suspension: msg('Suspension'),
  body: msg('Body and frame'),
  'speed-control': msg('Speed control'),
  'driver-assistance': msg('Driver assistance'),
  lights: msg('Lights'),
  visibility: msg('Windshield and wipers'),
  'tires-wheels': msg('Tires and wheels'),
  'seats-belts': msg('Seats and seat belts'),
};

const areaName = (slug: string) => t(AREA_LABELS[slug] ?? problemArea(slug)?.label ?? slug);

/** Since when: a buyer of a used car looks back about this far. */
const SINCE = [0, 2010, 2015, 2020];

const BODIES = [
  'suv',
  'sedan',
  'truck',
  'hatchback',
  'minivan',
  'coupe',
  'wagon',
  'convertible',
  'van',
];

/**
 * Search by problem: pick what owners complain of (the transmission, the
 * engine, the A/C) and see the model years they complained of most about it
 * to NHTSA, narrowed to a body style and the years a buyer looks at. Each
 * year opens its page, where its record says the rest.
 */
export default function Problems() {
  const { area: slug } = useParams<{ area?: string }>();
  const [params, setParams] = useSearchParams();
  const body = params.get('body') ?? '';
  const from = Number(params.get('from')) || 0;
  // One model's years ("toyota/rav4"), as a search for its problems links here.
  const model = /^[a-z0-9-]+\/[a-z0-9-]+$/.test(params.get('model') ?? '')
    ? params.get('model')!
    : '';
  const area = slug ? problemArea(slug) : undefined;

  const [areas, setAreas] = useState<ProblemAreaSummary[] | null>(null);
  const [areasFailed, setAreasFailed] = useState(false);
  const [ranking, setRanking] = useState<ProblemRanking | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const areaRow = useRef<HTMLUListElement>(null);
  const bodyRow = useRef<HTMLDivElement>(null);
  // Again once the counts are in: they widen the chips before it.
  useChosenInView(areaRow, `${area?.slug ?? ''}:${areas ? 'counted' : ''}`);
  useChosenInView(bodyRow, body);

  usePageMeta(
    area
      ? t('{area} problems: the model years owners complained of most', {
          area: areaName(area.slug),
        })
      : t('Search by problem'),
    t(
      'Pick a problem, the transmission, the engine, the airbags, and see the model years owners complained of most about it to NHTSA, by body style and year.',
    ),
  );

  useEffect(() => {
    const controller = new AbortController();
    api
      .getProblemAreas({ signal: controller.signal })
      .then(setAreas)
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setAreasFailed(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!area) {
      setRanking(null);
      setStatus('ready');
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    api
      .getProblemRanking(
        area.slug,
        { body: body || undefined, from: from || undefined, model: model || undefined },
        {
          signal: controller.signal,
        },
      )
      .then((data) => {
        setRanking(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [area, body, from, model, attempt]);

  const setFilter = (key: 'body' | 'from' | 'model', value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const count = (s: string) => areas?.find((a) => a.slug === s)?.complaints;
  const top = ranking?.rows[0]?.count ?? 0;
  const bodyLabel = BODY_TYPES.find((b) => b.id === body)?.label;
  // The model's name as its rows give it; its address's words until they come.
  const first = ranking?.rows[0];
  const modelName = model
    ? first && `/models/${model}` === first.modelPath
      ? `${first.make} ${first.name}`
      : model
          .split('/')
          .map((part) => part.replace(/-/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()))
          .join(' ')
    : '';

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader
        title={area ? areaName(area.slug) : t('Search by problem')}
        subtitle={t(
          'The model years owners complained of most to NHTSA about each part, worst first.',
        )}
      />

      {/* Every problem area, the one in view lit; a line that swipes on a
          phone once one is chosen, so its ranking starts on the first screen. */}
      <nav aria-label={t('Problems')} className="mt-6">
        <ul ref={areaRow} className={area ? SWIPE_ROW : 'flex flex-wrap gap-2'}>
          {PROBLEM_AREAS.map((a) => (
            <li key={a.slug} className="shrink-0">
              <Link
                to={`/problems/${a.slug}${params.toString() ? `?${params}` : ''}`}
                aria-current={a.slug === area?.slug ? 'page' : undefined}
                className={`chip relative min-h-[40px] gap-2 whitespace-nowrap ${a.slug === area?.slug ? 'chip-on' : ''}`}
              >
                {areaName(a.slug)}
                {/* The count's room from the first paint, wide enough for
                    "214,719": arriving, the counts widened every chip, the row
                    wrapped a line further and the page dropped by a chip. */}
                {!areasFailed && (
                  <span
                    className={`inline-block min-w-[7ch] text-right tabular-nums text-xs ${a.slug === area?.slug ? '' : 'text-zinc-500'}`}
                  >
                    {count(a.slug) != null && (
                      <>
                        {/* Read out as "Engine, 38,001", not "Engine38,001". */}
                        <span className="sr-only">,</span> {fmtNumber(count(a.slug)!)}
                      </>
                    )}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!area ? (
        <p className="mt-8 text-[15px] text-zinc-400 max-w-2xl leading-relaxed">
          {t(
            'Choose a problem above. Each count is owners’ complaints to NHTSA about it, in the model years where it is among the five parts complained of most.',
          )}
        </p>
      ) : (
        <>
          {/* Narrow it: a body style, the years a buyer looks at; one model's years alone. */}
          <div className="mt-3 sm:mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            {model ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="chip chip-on">{t('Only the {model}', { model: modelName })}</span>
                <button
                  type="button"
                  onClick={() => setFilter('model', '')}
                  className="min-h-[40px] text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
                >
                  {t('Every model')}
                </button>
              </p>
            ) : (
              <div
                ref={bodyRow}
                className={`${SWIPE_ROW} items-center w-[calc(100%+2rem)] sm:w-auto`}
                role="group"
                aria-label={t('Body style')}
              >
                <button
                  type="button"
                  aria-pressed={!body}
                  onClick={() => setFilter('body', '')}
                  className={`chip shrink-0 whitespace-nowrap ${!body ? 'chip-on' : ''}`}
                >
                  {t('Every body style')}
                </button>
                {BODIES.map((id) => {
                  const type = BODY_TYPES.find((b) => b.id === id);
                  if (!type) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={body === id}
                      onClick={() => setFilter('body', body === id ? '' : id)}
                      className={`chip shrink-0 whitespace-nowrap ${body === id ? 'chip-on' : ''}`}
                    >
                      {t(type.label)}
                    </button>
                  );
                })}
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-zinc-400">
              {t('Model years')}
              <select
                value={from}
                onChange={(e) => setFilter('from', e.target.value === '0' ? '' : e.target.value)}
                className="min-h-[40px] bg-zinc-950 border border-zinc-700 px-2 text-white"
              >
                {SINCE.map((year) => (
                  <option key={year} value={year}>
                    {year ? t('{year} and newer', { year }) : t('Every year')}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <section aria-labelledby="ranking" className="mt-8">
            <h2 id="ranking" className="block-title mb-1">
              {model
                ? t('Which {model} years owners complained of most about the {area}', {
                    model: modelName,
                    area: areaName(area.slug).toLowerCase(),
                  })
                : bodyLabel
                  ? t('Most complaints about the {area}: {body}', {
                      area: areaName(area.slug).toLowerCase(),
                      body: t(bodyLabel),
                    })
                  : t('Most complaints about the {area}', {
                      area: areaName(area.slug).toLowerCase(),
                    })}
            </h2>
            {/* Its line is there before the first ranking, so the list does
                not drop under it as the ranking comes. */}
            <p className="text-sm text-zinc-400 mb-4">
              {ranking
                ? t('{count} model years with complaints about it on file.', {
                    count: fmtNumber(ranking.matched),
                  })
                : '\u00a0'}
            </p>

            {status === 'error' ? (
              <LoadFailed
                message={t('Could not load the ranking.')}
                onRetry={() => setAttempt((n) => n + 1)}
              />
            ) : status === 'loading' && !ranking ? (
              <ol aria-hidden className="border-t border-zinc-800">
                {Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="h-16 border-b border-zinc-900 animate-pulse" />
                ))}
              </ol>
            ) : ranking && ranking.rows.length === 0 ? (
              <p className="text-sm text-zinc-400">{t('None on file for these choices.')}</p>
            ) : (
              <ol
                className={`border-t border-zinc-800 transition-opacity ${status === 'loading' ? 'opacity-50' : ''}`}
              >
                {ranking?.rows.map((row, index) => (
                  <li key={`${row.path}-${row.year}`} className="border-b border-zinc-800">
                    <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] sm:grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-5 py-3">
                      <span className="text-xl sm:text-2xl font-bold leading-none tabular-nums tracking-[-0.04em] text-zinc-500">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-baseline justify-between gap-3">
                          <Link
                            to={row.path}
                            className="text-[15px] sm:text-base font-semibold text-white truncate hover:underline underline-offset-4 decoration-zinc-500"
                          >
                            {row.year} {row.make} {row.name}
                          </Link>
                          <span className="shrink-0 text-sm tabular-nums text-zinc-200">
                            {fmtNumber(row.count)}
                          </span>
                        </span>
                        <span aria-hidden className="mt-2 block h-1.5 bg-zinc-900 overflow-hidden">
                          <span
                            className="block h-full bg-amber-300/80"
                            style={{
                              width: `${Math.max(2, (row.count / Math.max(1, top)) * 100)}%`,
                            }}
                          />
                        </span>
                        <span className="mt-1.5 block text-xs text-zinc-500">
                          {t('{share}% of the year’s {total} complaints', {
                            share: Math.round((row.count / Math.max(1, row.total)) * 100),
                            total: fmtNumber(row.total),
                          })}
                        </span>
                      </span>
                      <Link
                        to={row.modelPath}
                        className="hidden sm:inline-flex min-h-[40px] items-center text-sm text-zinc-400 hover:text-white underline underline-offset-4 decoration-zinc-700"
                      >
                        {t('Every year')}
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      <p className="mt-8 text-xs text-zinc-500 leading-relaxed max-w-3xl">
        {t(
          'From owners’ complaints to NHTSA in the United States, where the same models are sold. Counts are not adjusted for how many of each were sold: a best seller gathers more. A model page compares a model’s years with each other.',
        )}{' '}
        <Link
          to="/methodology#reading-the-records"
          className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('How this is worked out')}
        </Link>
      </p>
    </div>
  );
}
