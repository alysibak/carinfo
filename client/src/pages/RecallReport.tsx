import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { RecallReport as Report, ReportCount } from '@carinfo/types/records.types';
import { PageHeader } from '../components/PageHeader';
import { LoadFailed } from '../components/ui';
import CoveredModels from '../components/CoveredModels';
import { usePageMeta } from '../utils/pageMeta';
import RecallViews from '../components/RecallViews';
import { SWIPE_ROW, useChosenInView } from '../utils/swipeRow';
import { complaintPart, recallHeadline } from '../utils/recalls';
import { investigationKind, investigationPart, investigationText } from '../utils/investigations';
import { t, tp } from '../i18n';
import { fmtDate, fmtNumber } from '../i18n/format';

/** The newest years as chips; the rest in a list. */
const CHIP_YEARS = 8;

/**
 * The year chips' room while the report comes: as many empty chips, four
 * figures wide each, and the line for earlier years. The report dropped them
 * all a chip row and a line further down when it arrived.
 */
function YearsPending() {
  return (
    <div aria-hidden className="-mt-2 mb-8 animate-pulse motion-reduce:animate-none">
      <ul className={SWIPE_ROW}>
        {Array.from({ length: CHIP_YEARS }, (_, i) => (
          <li key={i} className="shrink-0">
            <span className="chip min-h-[40px] tabular-nums">
              <span className="invisible">0000</span>
            </span>
          </li>
        ))}
      </ul>
      <span className="mt-3 inline-flex items-center gap-2 text-sm invisible">
        {t('Earlier years')}
        <select disabled className="min-h-[40px] border border-zinc-700 px-2">
          <option>{t('Choose a year')}</option>
        </select>
      </span>
    </div>
  );
}

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

/** 3184190 → "3.2M" ("3,2 M"): a count in millions in a few characters. */
const compact = (n: number) =>
  n >= 1_000_000 ? fmtNumber(n, { notation: 'compact', maximumFractionDigits: 1 }) : fmtNumber(n);

/** "2025-11" → "November 2025", "Nov" or "N". */
const monthName = (month: string, style: 'long' | 'short' | 'narrow') =>
  fmtDate(`${month}-01`, style === 'long' ? { month: 'long', year: 'numeric' } : { month: style });

/** A big count over what it counts, and the year before's beneath. */
function Figure({
  value,
  full,
  label,
  before,
}: {
  value: string;
  /** The count in full, for a screen reader, where the value is shortened. */
  full?: string;
  label: string;
  before?: string;
}) {
  return (
    <div className="min-w-0 flex flex-col px-3 sm:px-6 first:pl-0 py-5">
      <dt className="order-2 mt-2 text-[13px] text-zinc-300 leading-snug">{label}</dt>
      <dd className="order-1 text-[1.75rem] sm:text-5xl font-bold tabular-nums tracking-[-0.04em] leading-none text-white">
        {full ? (
          <>
            <span aria-hidden>{value}</span>
            <span className="sr-only">{full}</span>
          </>
        ) : (
          value
        )}
      </dd>
      {before && (
        <dd className="order-3 mt-1 text-xs tabular-nums text-zinc-500 leading-snug">{before}</dd>
      )}
    </div>
  );
}

/** Each month's recalls as a bar, each to the month's list; months to come left empty. */
function Months({ report }: { report: Report }) {
  const most = Math.max(1, ...report.byMonth.map((entry) => entry.count));
  return (
    <section aria-labelledby="by-month">
      <h2 id="by-month" className="block-title">
        {t('Recalls by month')}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">{t('A month’s bar opens its recalls.')}</p>
      <ol className="mt-5 grid grid-cols-12 gap-1 sm:gap-2 h-44">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${report.year}-${String(i + 1).padStart(2, '0')}`;
          const entry = report.byMonth.find((row) => row.month === month);
          const height = entry ? Math.max(1, (entry.count / most) * 82) : 0;
          return (
            <li key={month} className="grid grid-rows-[minmax(0,1fr)_auto] gap-1.5 min-w-0">
              {entry ? (
                <Link
                  to={`/recalls/${month}`}
                  aria-label={tp(
                    entry.count,
                    '{month}: {count} recall',
                    '{month}: {count} recalls',
                    {
                      month: monthName(month, 'long'),
                      count: fmtNumber(entry.count),
                    },
                  )}
                  className="group relative block"
                >
                  <span
                    aria-hidden
                    className="absolute inset-x-0 text-center text-[11px] sm:text-xs tabular-nums text-zinc-400 group-hover:text-white"
                    style={{ bottom: `calc(${height}% + 4px)` }}
                  >
                    {entry.count}
                  </span>
                  <span
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 bg-zinc-500 group-hover:bg-white group-focus-visible:bg-white transition-colors"
                    style={{ height: `${height}%` }}
                  />
                </Link>
              ) : (
                <span />
              )}
              <span
                aria-hidden
                className={`text-center text-[11px] sm:text-xs ${entry ? 'text-zinc-300' : 'text-zinc-500'}`}
              >
                <span className="sm:hidden">{monthName(month, 'narrow')}</span>
                <span className="hidden sm:inline">{monthName(month, 'short')}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Makes, models or systems by recalls, most first; equal counts share a place. */
function Ranking({
  id,
  title,
  rows,
  name = (row) => row.label,
}: {
  id: string;
  title: string;
  rows: ReportCount[];
  name?: (row: ReportCount) => string;
}) {
  const most = Math.max(1, ...rows.map((row) => row.recalls));
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="block-title">
        {title}
      </h2>
      <ol className="mt-3 border-t border-zinc-800">
        {rows.map((row) => (
          <li
            key={row.label}
            className="grid grid-cols-[1.75rem_minmax(0,1fr)_3rem] items-center gap-x-3 py-2.5 border-b border-zinc-800"
          >
            <span className="text-sm tabular-nums text-zinc-500">
              {rows.findIndex((other) => other.recalls === row.recalls) + 1}
            </span>
            <span className="min-w-0">
              {row.path ? (
                <Link
                  to={row.path}
                  className="block truncate text-[15px] font-semibold text-white hover:underline underline-offset-4 decoration-zinc-500"
                >
                  {name(row)}
                </Link>
              ) : (
                <span className="block truncate text-[15px] font-semibold text-white">
                  {name(row)}
                </span>
              )}
              <span aria-hidden className="mt-1.5 block h-1 bg-zinc-900">
                <span
                  className="block h-full bg-zinc-400"
                  style={{ width: `${(row.recalls / most) * 100}%` }}
                />
              </span>
            </span>
            <span className="text-right text-sm tabular-nums text-zinc-200">
              {fmtNumber(row.recalls)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The year's recalls that covered the most vehicles in Canada, each to its notice. */
function Biggest({ report }: { report: Report }) {
  return (
    <section aria-labelledby="biggest" className="max-w-4xl">
      <h2 id="biggest" className="block-title">
        {t('The biggest recalls')}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">{t('By vehicles covered in Canada.')}</p>
      <ol className="mt-3 border-b border-zinc-800">
        {report.biggest.map((recall) => {
          const headline = recallHeadline(recall.summary);
          return (
            <li
              key={recall.number}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-4 border-t border-zinc-800"
            >
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-white">
                  {complaintPart(recall.system)}
                </h3>
                {headline && <p className="mt-1 text-sm text-zinc-300 leading-snug">{headline}</p>}
                <CoveredModels models={recall.models} more={recall.moreModels} />
                <p className="mt-2 text-xs text-zinc-500">
                  <time dateTime={recall.date}>
                    {fmtDate(recall.date, { month: 'long', day: 'numeric' })}
                  </time>
                  {' · '}
                  <Link
                    to={`/recalls/${recall.date.slice(0, 7)}#recall-${recall.number}`}
                    className={linkClass}
                  >
                    {t('Recall {number}', { number: recall.number })}
                  </Link>
                </p>
              </div>
              <p className="text-right">
                <span className="block text-lg sm:text-2xl font-bold tabular-nums leading-none text-white">
                  {fmtNumber(recall.units ?? 0)}
                </span>
                <span className="block mt-1 text-xs text-zinc-500">{t('in Canada')}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** What NHTSA opened and closed that year, and the latest it opened. */
function Investigations({ report }: { report: Report }) {
  const { year } = report;
  const { closed, closedWithRecall, latest } = report.investigations;
  return (
    <section aria-labelledby="investigations" className="max-w-4xl">
      <h2 id="investigations" className="block-title">
        {t('NHTSA’s investigations')}
      </h2>
      <p className="mt-1 text-sm text-zinc-400 leading-relaxed">
        {t(
          'Most cars sold in Canada are sold in the United States too, where NHTSA looks into possible defects. Many of its investigations end in a recall here.',
        )}
      </p>
      <p className="mt-3 text-sm text-zinc-200">
        {closed
          ? tp(
              closed,
              'NHTSA closed {count} investigation in {year}, {recalls} with a recall.',
              'NHTSA closed {count} investigations in {year}, {recalls} with a recall.',
              { count: fmtNumber(closed), year, recalls: fmtNumber(closedWithRecall) },
            )
          : t('NHTSA closed no investigations in {year}.', { year })}
      </p>
      {latest.length > 0 && (
        <>
          <p className="mt-6 text-[13px] font-semibold text-zinc-400">
            {t('The latest opened in {year}', { year })}
          </p>
          <ol className="mt-2 border-b border-zinc-800">
            {latest.map((record) => (
              <li
                key={record.id}
                className="grid grid-cols-[3.5rem_minmax(0,1fr)] sm:grid-cols-[5rem_minmax(0,1fr)] gap-x-3 sm:gap-x-5 py-4 border-t border-zinc-800"
              >
                <time
                  dateTime={record.opened}
                  className="pt-0.5 text-sm tabular-nums text-zinc-400"
                >
                  {fmtDate(record.opened, { month: 'short', day: 'numeric' })}
                </time>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-white">
                    {investigationText(record.subject)}
                  </h3>
                  <p className="mt-1 text-[13px] text-zinc-400">
                    {investigationPart(record.component)} · {investigationKind(record.kind)}{' '}
                    {record.id} ·{' '}
                    {record.recall
                      ? t('led to recall {number}', { number: record.recall })
                      : record.closed
                        ? t('closed {date}', { date: fmtDate(record.closed) })
                        : t('still open')}
                  </p>
                  <CoveredModels models={record.models} more={record.moreModels} />
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="mt-4 text-sm">
        <Link to="/investigations" className={linkClass}>
          {t('Every open investigation')}
        </Link>
      </p>
    </section>
  );
}

/**
 * The CarInfo recall report: a year of recalls in Canada for the cars on the
 * site, month by month, the makes, models and systems recalled most, the
 * biggest recalls, and NHTSA's investigations that year. Counts, not
 * judgments: a make with more models on the road has more to recall.
 */
export default function RecallReport() {
  const { year: chosen } = useParams<{ year?: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<Report | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const yearRow = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    api
      .getRecallReport(chosen, { signal: controller.signal })
      .then((data) => {
        setReport(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name === 'AbortError') return;
        setStatus(error instanceof HttpError && error.status === 404 ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [chosen, attempt]);

  const shown = status === 'ready' ? report : null;
  const year = shown?.year ?? (chosen ? Number(chosen) : undefined);
  const title = year ? t('Recall report {year}', { year }) : t('Recall report');
  const subtitle = !shown
    ? t(
        'Car recalls in Canada for the cars on CarInfo, year by year: month by month, the makes and models recalled most, the biggest recalls, and NHTSA’s investigations.',
      )
    : shown.partial
      ? t(
          'Car recalls in Canada in {year} so far, for the cars on CarInfo: month by month, the makes and models recalled most, the biggest recalls, and NHTSA’s investigations.',
          { year: shown.year },
        )
      : t(
          'Car recalls in Canada in {year}, for the cars on CarInfo: month by month, the makes and models recalled most, the biggest recalls, and NHTSA’s investigations.',
          { year: shown.year },
        );
  usePageMeta(title, subtitle);

  const years = report?.years ?? [];
  const at = year ? years.indexOf(year) : -1;
  useChosenInView(yearRow, `${year ?? ''}:${years.length}`);

  const before = shown?.before;
  const beforeText = (count: string) =>
    before && shown
      ? before.to
        ? t('{count} to {date}', {
            count,
            date: fmtDate(before.to, { month: 'long', day: 'numeric', year: 'numeric' }),
          })
        : t('{count} in {year}', { count, year: shown.year - 1 })
      : undefined;

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader title={title} subtitle={subtitle} />
      <RecallViews open="year" />

      {years.length === 0 && status === 'loading' && <YearsPending />}
      {years.length > 0 && (
        <nav aria-label={t('Years')} className="-mt-2 mb-8">
          <ul ref={yearRow} className={SWIPE_ROW}>
            {years.slice(0, CHIP_YEARS).map((entry) => (
              <li key={entry} className="shrink-0">
                <Link
                  to={`/recall-report/${entry}`}
                  aria-current={entry === year ? 'page' : undefined}
                  className={`chip min-h-[40px] tabular-nums ${entry === year ? 'chip-on' : ''}`}
                >
                  {entry}
                </Link>
              </li>
            ))}
          </ul>
          {years.length > CHIP_YEARS && (
            <label className="mt-3 inline-flex items-center gap-2 text-sm text-zinc-400">
              {t('Earlier years')}
              <select
                value={at >= CHIP_YEARS ? String(year) : ''}
                onChange={(e) => e.target.value && navigate(`/recall-report/${e.target.value}`)}
                className="min-h-[40px] bg-zinc-950 border border-zinc-700 px-2 text-white"
              >
                <option value="">{t('Choose a year')}</option>
                {years.slice(CHIP_YEARS).map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </label>
          )}
        </nav>
      )}

      {status === 'missing' ? (
        <p className="text-sm text-zinc-400">
          {t('No report for that year: too few recalls on file.')}{' '}
          <Link to="/recall-report" className={linkClass}>
            {t('The latest report')}
          </Link>
        </p>
      ) : status === 'error' ? (
        <LoadFailed
          message={t('Could not load the records.')}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : !shown ? (
        // Its own element, not one the report takes over: React gave the third
        // box to the rankings, which land lower, and counted that as a jump.
        <div key="pending" aria-hidden className="space-y-3">
          <div className="h-28 border-y border-zinc-800 animate-pulse" />
          <div className="h-56 border-b border-zinc-800 animate-pulse" />
          <div className="h-72 border-b border-zinc-800 animate-pulse" />
        </div>
      ) : (
        <div key="report" className="space-y-14">
          <dl className="grid grid-cols-3 divide-x divide-zinc-800 border-y border-zinc-800">
            <Figure
              value={fmtNumber(shown.recalls)}
              label={shown.partial ? t('recalls in Canada so far') : t('recalls in Canada')}
              before={beforeText(fmtNumber(before?.recalls ?? 0))}
            />
            <Figure
              value={compact(shown.units)}
              full={fmtNumber(shown.units)}
              label={t('vehicles covered')}
              before={beforeText(compact(before?.units ?? 0))}
            />
            <Figure
              value={fmtNumber(shown.investigations.opened)}
              label={t('investigations opened by NHTSA')}
              before={beforeText(fmtNumber(before?.opened ?? 0))}
            />
          </dl>

          <Months report={shown} />

          <div>
            <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-3">
              <Ranking id="makes" title={t('Most recalled makes')} rows={shown.makes} />
              <Ranking id="models" title={t('Most recalled models')} rows={shown.models} />
              <Ranking
                id="systems"
                title={t('What was recalled')}
                rows={shown.systems}
                name={(row) => complaintPart(row.label)}
              />
            </div>
            <p className="mt-4 text-xs text-zinc-500 leading-relaxed max-w-3xl">
              {t(
                'Counts, not judgments: a make with more models on the road has more to recall, and one recall can cover many models.',
              )}
            </p>
          </div>

          <Biggest report={shown} />

          <Investigations report={shown} />
        </div>
      )}

      <p className="mt-12 text-xs text-zinc-500 leading-relaxed max-w-3xl">
        {t(
          'From Transport Canada’s recall records, under the Open Government Licence – Canada, and NHTSA’s investigations. A recall covers only some vehicles of the years named: check a VIN with the maker or on a car’s page.',
        )}
        {shown?.asOf ? ` ${t('Records as of {date}.', { date: fmtDate(shown.asOf) })}` : ''}{' '}
        <Link to="/methodology#reading-the-records" className={linkClass}>
          {t('How this is worked out')}
        </Link>
      </p>
    </div>
  );
}
