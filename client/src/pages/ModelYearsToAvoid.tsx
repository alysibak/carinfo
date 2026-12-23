import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { AvoidYear, ModelYearsToAvoid as Model } from '@carinfo/types/years-to-avoid.types';
import { areaOfPart } from '@carinfo/shared/problem-areas';
import { PageHeader } from '../components/PageHeader';
import { LoadFailed } from '../components/ui';
import { usePageMeta } from '../utils/pageMeta';
import { complaintPart } from '../utils/recalls';
import { t, tp } from '../i18n';
import { fmtDate, fmtNumber } from '../i18n/format';

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

/** "3.2× a typical RAV4 year", or, against a typical year of none, that. */
function against(times: number, name: string): string {
  return times > 0
    ? t('{times}× a typical {name} year', { times: fmtNumber(times), name })
    : t('where a typical year has none');
}

/** [2007, 2019, 2006] → "2007, 2019 and 2006". */
const yearsWords = (years: number[]) =>
  years.length < 2
    ? years.join('')
    : t('{first} and {last}', {
        first: years.slice(0, -1).join(', '),
        last: years[years.length - 1],
      });

const complaintsWords = (count: number) =>
  tp(count, '{count} complaint', '{count} complaints', { count: fmtNumber(count) });

/** Every year's complaints, as bars against a typical year's: the years to avoid stand out. */
function ComplaintsChart({ model, className = '' }: { model: Model; className?: string }) {
  const most = Math.max(1, ...model.years.map((row) => row.complaints ?? 0));
  const typicalAt = Math.min(100, (model.typical / most) * 100);
  const tone = (standing?: string) =>
    standing === 'avoid'
      ? 'bg-amber-300'
      : standing === 'best'
        ? 'bg-accent'
        : standing === 'too-new'
          ? 'bg-zinc-600'
          : 'bg-zinc-500';
  return (
    <section aria-labelledby="by-year" className={className}>
      <h2 id="by-year" className="block-title">
        {t('Complaints by year')}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">
        {t('The line is a typical year: {count}.', { count: complaintsWords(model.typical) })}
      </p>
      <ol className="mt-4 space-y-1">
        {model.years.map((row) => (
          <li
            key={row.year}
            className="grid grid-cols-[3rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm"
          >
            <Link to={row.path} className="tabular-nums text-zinc-300 hover:text-white">
              {row.year}
            </Link>
            <span className="relative h-3 bg-zinc-900" aria-hidden>
              <span
                className={`absolute inset-y-0 left-0 print-ink ${tone(row.standing)}`}
                style={{ width: `${((row.complaints ?? 0) / most) * 100}%` }}
              />
              <span
                className="absolute -inset-y-1 w-px bg-white/60 print-ink print:bg-[#000]"
                style={{ left: `${typicalAt}%` }}
              />
            </span>
            <span className="text-right tabular-nums text-zinc-400">
              {fmtNumber(row.complaints ?? 0)}
              <span className="sr-only">
                {' '}
                {row.standing === 'avoid'
                  ? t('a year to avoid')
                  : row.standing === 'best'
                    ? t('a best year')
                    : row.standing === 'too-new'
                      ? t('too new to judge')
                      : ''}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-400" aria-hidden>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-amber-300 print-ink" />
          {t('Year to avoid')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-accent print-ink" />
          {t('Best year')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-zinc-600 print-ink" />
          {t('Too new to judge')}
        </span>
      </p>
    </section>
  );
}

/** One year to avoid: how bad, what about, and what else is on record for it. */
function AvoidEntry({ row, model }: { row: AvoidYear; model: Model }) {
  const modelParam = model.modelPath.replace(/^\/models\//, '');
  return (
    <li className="py-5 border-t border-zinc-800">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <Link
          to={row.path}
          className="text-3xl font-bold tabular-nums leading-none text-amber-300 hover:underline underline-offset-4"
        >
          {row.year}
        </Link>
        <span className="text-[15px] text-white">
          {complaintsWords(row.complaints)} · {against(row.times, model.name)}
        </span>
      </div>
      {row.parts.length > 0 && (
        <div className="mt-3">
          <h3 className="text-[13px] text-zinc-400">{t('What owners complained of')}</h3>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {row.parts.map(([part, count]) => {
              const area = areaOfPart(part);
              const label = complaintPart(part);
              return (
                <li key={part} className="text-zinc-200">
                  {area ? (
                    <Link
                      to={`/problems/${area.slug}?model=${modelParam}`}
                      className="underline underline-offset-4 decoration-zinc-700 hover:text-white hover:decoration-zinc-400"
                    >
                      {label}
                    </Link>
                  ) : (
                    label
                  )}{' '}
                  <span className="tabular-nums text-zinc-500">{fmtNumber(count)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="mt-3 text-sm text-zinc-400">
        {[
          row.recalls != null
            ? tp(row.recalls, '{count} recall in Canada', '{count} recalls in Canada', {
                count: fmtNumber(row.recalls),
              })
            : null,
          row.firstOfGeneration ? t('the first year of a new generation') : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {row.investigations.length > 0 && (
        <p className="mt-2 text-sm text-amber-200">
          {t('Under investigation by NHTSA:')}{' '}
          {row.investigations.map((record) => record.subject).join('; ')}
        </p>
      )}
      <Link
        to={row.path}
        className={`mt-3 inline-flex min-h-[40px] items-center text-sm ${linkClass}`}
      >
        {t('The {year} {name}’s records', { year: row.year, name: model.name })} →
      </Link>
    </li>
  );
}

function YearRows({ rows, note }: { rows: Model['best']; note?: string }) {
  return (
    <ul className="mt-3 border-b border-zinc-800">
      {rows.map((row) => (
        <li key={row.year} className="border-t border-zinc-800">
          <Link
            to={row.path}
            className="flex items-baseline justify-between gap-4 min-h-[48px] py-3 hover:bg-zinc-950"
          >
            <span className="text-lg font-semibold tabular-nums text-white">{row.year}</span>
            <span className="text-sm text-zinc-400 text-right">
              {note ??
                [
                  row.complaints != null ? complaintsWords(row.complaints) : null,
                  row.recalls != null
                    ? tp(row.recalls, '{count} recall in Canada', '{count} recalls in Canada', {
                        count: fmtNumber(row.recalls),
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * A model's years to avoid, and why: each year's owner complaints against a
 * typical year of the model, what they were about, its recalls in Canada and
 * NHTSA's open investigations; then its best years and the years too new to
 * judge. The rules are the model page's (@carinfo/shared/year-verdict).
 */
export default function ModelYearsToAvoid() {
  const { make = '', model: modelSlug = '' } = useParams<{ make: string; model: string }>();
  const [model, setModel] = useState<Model | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    api
      .getModelYearsToAvoid(make, modelSlug, { signal: controller.signal })
      .then((data) => {
        setModel(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name === 'AbortError') return;
        setStatus(error instanceof HttpError && error.status === 404 ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [make, modelSlug, attempt]);

  const full = model ? `${model.make} ${model.name}` : '';
  const avoidYears = model?.avoid.map((row) => row.year) ?? [];
  const summary = !model
    ? ''
    : !model.weighed
      ? t('Too few years of {name} records on file to call a year to avoid.', { name: full })
      : avoidYears.length
        ? model.since
          ? t(
              'Owners complained most about the {years} {name}, against its other years since {from}.',
              { years: yearsWords(avoidYears), name: model.name, from: model.since },
            )
          : t('Owners complained most about the {years} {name}, against its other years.', {
              years: yearsWords(avoidYears),
              name: model.name,
            })
        : model.since
          ? t(
              'No {name} year since {from} stands out: owners’ complaints are spread evenly over those years.',
              { name: full, from: model.since },
            )
          : t('No {name} year stands out: owners’ complaints are spread evenly over its years.', {
              name: full,
            });

  usePageMeta(
    model ? t('{name} years to avoid', { name: full }) : t('Years to avoid'),
    summary || undefined,
  );

  if (status === 'missing') {
    return (
      <div className="page-wrap pt-8 sm:pt-10 pb-16">
        <PageHeader title={t('Years to avoid')} />
        <p className="text-sm text-zinc-400">
          {t('No such model on CarInfo.')}{' '}
          <Link to="/years-to-avoid" className={linkClass}>
            {t('Every model’s years to avoid')}
          </Link>
        </p>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="page-wrap pt-8 sm:pt-10 pb-16">
        <PageHeader title={t('Years to avoid')} />
        <LoadFailed
          message={t('Could not load the records.')}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </div>
    );
  }
  if (!model) {
    // The header's room, as tall as the one that comes: its back link, the
    // title and a summary of the usual length, in the address's words and
    // unseen, since "cr-v" reads "Cr V". A short bar stood in for it, and the
    // page dropped a few lines when the records arrived.
    const name = [make, modelSlug]
      .map((part) => part.replace(/-/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()))
      .join(' ');
    return (
      <div className="page-wrap pt-8 sm:pt-10 pb-16" aria-busy="true">
        <div aria-hidden className="invisible">
          <PageHeader
            title={t('{name} years to avoid', { name })}
            subtitle={t(
              'Owners complained most about the {years} {name}, against its other years.',
              {
                years: yearsWords([2006, 2007, 2016]),
                name,
              },
            )}
            backTo={`/models/${make}/${modelSlug}`}
            backLabel={name}
          />
        </div>
        {/* Its own element, not one the years take over: React gave the
            pulsing box to them, and Chrome counted that as a jump of the
            whole page (0.2) though nothing moved. */}
        <div
          key="pending"
          className="h-64 bg-zinc-950 border border-zinc-900 animate-pulse motion-reduce:animate-none"
        />
      </div>
    );
  }

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader
        title={t('{name} years to avoid', { name: full })}
        subtitle={summary}
        backTo={model.modelPath}
        backLabel={full}
      />

      {/* On a wide screen the chart stands beside the years; on a phone, after them. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:gap-x-14 xl:gap-x-20 lg:items-start">
        <div className="min-w-0 max-w-3xl">
          {model.avoid.length > 0 && (
            <section aria-labelledby="years-to-avoid">
              <h2 id="years-to-avoid" className="block-title">
                {t('Years to avoid')}
              </h2>
              <ol className="mt-3 border-b border-zinc-800">
                {model.avoid.map((row) => (
                  <AvoidEntry key={row.year} row={row} model={model} />
                ))}
              </ol>
            </section>
          )}

          {model.best.length > 0 && (
            <section aria-labelledby="best-years" className="mt-10">
              <h2 id="best-years" className="block-title">
                {t('Best years')}
              </h2>
              <YearRows rows={model.best} />
            </section>
          )}

          {model.tooNew.length > 0 && (
            <section aria-labelledby="too-new" className="mt-10">
              <h2 id="too-new" className="block-title">
                {t('Too new to judge')}
              </h2>
              <YearRows rows={model.tooNew} note={t('complaints still coming in')} />
            </section>
          )}
        </div>
        {model.weighed > 0 && <ComplaintsChart model={model} className="mt-10 lg:mt-0" />}
      </div>

      <p className="mt-10 max-w-3xl text-xs text-zinc-500 leading-relaxed">
        {model.weighed > 0 &&
          `${
            model.since
              ? t(
                  'Owner complaints (NHTSA) and recalls in Canada, against the model’s {count} other years since {from}. Not adjusted for sales.',
                  { count: model.weighed - 1, from: model.since },
                )
              : t(
                  'Owner complaints (NHTSA) and recalls in Canada, against the model’s {count} other years. Not adjusted for sales.',
                  { count: model.weighed - 1 },
                )
          } `}
        {model.asOf ? `${t('Records as of {date}.', { date: fmtDate(model.asOf) })} ` : ''}
        <Link to={model.modelPath} className={linkClass}>
          {t('Every {name} year, compared', { name: full })}
        </Link>
        {' · '}
        <Link to="/years-to-avoid" className={linkClass}>
          {t('Every model’s years to avoid')}
        </Link>
        {' · '}
        <Link to="/methodology#reading-the-records" className={linkClass}>
          {t('How this is worked out')}
        </Link>
      </p>
    </div>
  );
}
