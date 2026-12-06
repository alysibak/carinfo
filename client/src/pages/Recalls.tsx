import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { RecallFeed, RecallFeedItem } from '@carinfo/types/records.types';
import { PageHeader } from '../components/PageHeader';
import CoveredModels from '../components/CoveredModels';
import { Chevron, foldSummaryClass } from '../components/ui';
import { usePageMeta } from '../utils/pageMeta';
import { SWIPE_ROW, useChosenInView } from '../utils/swipeRow';
import { complaintPart, recallHeadline, recallIssueRest, recallNotice } from '../utils/recalls';
import { t, tp } from '../i18n';
import { fmtDate, fmtNumber } from '../i18n/format';

/** "2026-11" → "November 2026", or "Nov 2026". */
const monthName = (month: string, style: 'long' | 'short' = 'long') =>
  fmtDate(`${month}-01`, { month: style, year: 'numeric' });

/** The newest months as chips; the rest in a list by year. */
const CHIP_MONTHS = 12;

/** One recall: what, when, the models and their pages; the notice a tap away. */
function RecallEntry({ recall }: { recall: RecallFeedItem }) {
  const notice = recallNotice(recall.summary);
  const headline = recallHeadline(recall.summary);
  // The notice goes on from the line shown rather than say it twice.
  const rest = headline && !headline.endsWith('…') ? recallIssueRest(notice.issue) : notice.issue;
  return (
    <li
      id={`recall-${recall.number}`}
      className="grid grid-cols-[3.5rem_minmax(0,1fr)] sm:grid-cols-[5rem_minmax(0,1fr)] gap-x-3 sm:gap-x-5 py-4 border-t border-zinc-800 scroll-mt-20 target:bg-zinc-950"
    >
      <time dateTime={recall.date} className="pt-0.5 text-sm tabular-nums text-zinc-400">
        {fmtDate(recall.date, { month: 'short', day: 'numeric' })}
      </time>
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-white">
          {complaintPart(recall.system)}
          {recall.kind === 'compliance' && (
            <span className="font-normal text-zinc-500">{t(' · compliance')}</span>
          )}
        </h3>
        {headline && <p className="mt-1 text-sm text-zinc-300 leading-snug">{headline}</p>}
        <CoveredModels models={recall.models} more={recall.moreModels} />
        <details className="group/notice mt-2">
          <summary
            className={`${foldSummaryClass} justify-start min-h-[32px] text-xs text-zinc-500 hover:text-white`}
          >
            <span className="tabular-nums">
              {recall.units
                ? `${t('{count} in Canada', { count: fmtNumber(recall.units) })} · `
                : ''}
              {t('Recall {number}', { number: recall.number })}
            </span>
            <Chevron className="w-3 h-3 text-zinc-500 group-open/notice:rotate-180" />
          </summary>
          <div className="mt-1 space-y-2 text-sm text-zinc-300 leading-relaxed max-w-3xl">
            {rest && <p>{rest}</p>}
            {notice.risk && (
              <p>
                <span className="text-zinc-500">{t('Risk: ')}</span>
                {notice.risk}
              </p>
            )}
            {notice.remedy && (
              <p>
                <span className="text-zinc-500">{t('Remedy: ')}</span>
                {notice.remedy}
              </p>
            )}
          </div>
        </details>
      </div>
    </li>
  );
}

/**
 * Recalls in Canada as they come: the latest, or a month's, each with the
 * models and years it covers and their pages. From Transport Canada's
 * records, which the site fetches as they are published.
 */
export default function Recalls() {
  const { month } = useParams<{ month?: string }>();
  const navigate = useNavigate();
  const [feed, setFeed] = useState<RecallFeed | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const { hash } = useLocation();
  const monthRow = useRef<HTMLUListElement>(null);

  const title = month
    ? t('Recalls in Canada, {month}', { month: monthName(month) })
    : t('Latest recalls in Canada');
  usePageMeta(
    title,
    t(
      'Every recall Transport Canada issues for the cars on CarInfo, newest first, with the models and years it covers.',
    ),
  );

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    api
      .getRecallFeed(month, { signal: controller.signal })
      .then((data) => {
        setFeed(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name === 'AbortError') return;
        setStatus(error instanceof HttpError && error.status === 404 ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [month]);

  // A recall linked from the feed ("#recall-2026531"): to it, once the list is in.
  useEffect(() => {
    if (status !== 'ready' || !hash.startsWith('#recall-')) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [status, hash]);

  const months = useMemo(() => feed?.months ?? [], [feed]);
  useChosenInView(monthRow, `${month ?? ''}:${months.length}`);

  // The latest recalls span months: a heading for each.
  const groups = useMemo(() => {
    const list: Array<{ month: string; recalls: RecallFeedItem[] }> = [];
    for (const recall of feed?.recalls ?? []) {
      const of = recall.date.slice(0, 7);
      const last = list[list.length - 1];
      if (last?.month === of) last.recalls.push(recall);
      else list.push({ month: of, recalls: [recall] });
    }
    return list;
  }, [feed]);

  // The earlier months, by year, for the list.
  const earlier = useMemo(() => {
    const years = new Map<string, typeof months>();
    for (const entry of months.slice(CHIP_MONTHS)) {
      const year = entry.month.slice(0, 4);
      years.set(year, [...(years.get(year) ?? []), entry]);
    }
    return [...years];
  }, [months]);

  const at = month ? months.findIndex((m) => m.month === month) : -1;
  const older = at >= 0 ? months[at + 1] : undefined;
  const newer = at > 0 ? months[at - 1] : undefined;

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader
        title={title}
        subtitle={t(
          'Every recall Transport Canada issues for the cars on CarInfo, newest first, with the models and years it covers.',
        )}
        // A recall covers some of a year's vehicles: the VIN says whether it is yours.
        actions={
          <Link to="/vin" className="btn-secondary">
            {t('Check a VIN')}
          </Link>
        }
      />

      {months.length > 0 && (
        <nav aria-label={t('Months')} className="-mt-2">
          <ul ref={monthRow} className={SWIPE_ROW}>
            <li className="shrink-0">
              <Link
                to="/recalls"
                aria-current={!month ? 'page' : undefined}
                className={`chip whitespace-nowrap min-h-[40px] ${!month ? 'chip-on' : ''}`}
              >
                {t('Latest')}
              </Link>
            </li>
            {months.slice(0, CHIP_MONTHS).map((entry) => (
              <li key={entry.month} className="shrink-0">
                <Link
                  to={`/recalls/${entry.month}`}
                  aria-current={entry.month === month ? 'page' : undefined}
                  className={`chip relative whitespace-nowrap min-h-[40px] gap-2 ${entry.month === month ? 'chip-on' : ''}`}
                >
                  {monthName(entry.month, 'short')}
                  <span
                    className={`tabular-nums text-xs ${entry.month === month ? '' : 'text-zinc-500'}`}
                  >
                    <span className="sr-only">,</span> {entry.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {earlier.length > 0 && (
            <label className="mt-3 inline-flex items-center gap-2 text-sm text-zinc-400">
              {t('Earlier months')}
              <select
                value={at >= CHIP_MONTHS ? month : ''}
                onChange={(e) => e.target.value && navigate(`/recalls/${e.target.value}`)}
                className="min-h-[40px] bg-zinc-950 border border-zinc-700 px-2 text-white"
              >
                <option value="">{t('Choose a month')}</option>
                {earlier.map(([year, list]) => (
                  <optgroup key={year} label={year}>
                    {list.map((entry) => (
                      <option key={entry.month} value={entry.month}>
                        {monthName(entry.month)} ({entry.count})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
        </nav>
      )}

      <div className="mt-8">
        {status === 'missing' ? (
          <p className="text-sm text-zinc-400">
            {t('No recalls on file for that month.')}{' '}
            <Link to="/recalls" className="text-white underline underline-offset-4">
              {t('See the latest')}
            </Link>
          </p>
        ) : status === 'error' ? (
          <p className="text-sm text-amber-300">{t('Could not load the recalls. Try again.')}</p>
        ) : status === 'loading' && !feed ? (
          <ol aria-hidden className="border-b border-zinc-800">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="h-28 border-t border-zinc-800 animate-pulse" />
            ))}
          </ol>
        ) : (
          <div className={`transition-opacity ${status === 'loading' ? 'opacity-50' : ''}`}>
            {groups.map((group) => (
              <section key={group.month} aria-labelledby={`month-${group.month}`} className="mb-8">
                <div className="flex items-baseline justify-between gap-4 mb-1">
                  <h2 id={`month-${group.month}`} className="block-title">
                    {monthName(group.month)}
                  </h2>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {month
                      ? tp(group.recalls.length, '{count} recall', '{count} recalls', {
                          count: group.recalls.length,
                        })
                      : t('{count} shown', { count: group.recalls.length })}
                  </span>
                </div>
                <ol className="border-b border-zinc-800">
                  {group.recalls.map((recall) => (
                    <RecallEntry key={recall.number} recall={recall} />
                  ))}
                </ol>
              </section>
            ))}
            {(older || newer) && (
              <nav aria-label={t('Other months')} className="flex justify-between gap-4 text-sm">
                {older ? (
                  <Link
                    to={`/recalls/${older.month}`}
                    className="min-h-[44px] inline-flex items-center text-zinc-300 hover:text-white"
                  >
                    ← {monthName(older.month)}
                  </Link>
                ) : (
                  <span />
                )}
                {newer && (
                  <Link
                    to={`/recalls/${newer.month}`}
                    className="min-h-[44px] inline-flex items-center text-zinc-300 hover:text-white"
                  >
                    {monthName(newer.month)} →
                  </Link>
                )}
              </nav>
            )}
          </div>
        )}
      </div>

      <p className="mt-8 text-xs text-zinc-500 leading-relaxed max-w-3xl">
        {t(
          'From Transport Canada’s recall records, under the Open Government Licence – Canada. A recall covers only some vehicles of the years named: check a VIN with the maker or on a car’s page.',
        )}
        {feed?.asOf ? ` ${t('Records as of {date}.', { date: fmtDate(feed.asOf) })}` : ''}{' '}
        <Link
          to="/investigations"
          className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('Open investigations')}
        </Link>
        {' · '}
        <Link
          to="/recall-report"
          className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('The year in recalls')}
        </Link>
        {' · '}
        <a
          href="/recalls.xml"
          type="application/rss+xml"
          className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('Follow new recalls (RSS)')}
        </a>
      </p>
    </div>
  );
}
