import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/recordsApi';
import type { InvestigationFeed, InvestigationFeedItem } from '@carinfo/types/records.types';
import { PageHeader } from '../components/PageHeader';
import CoveredModels from '../components/CoveredModels';
import { CountHeading } from '../components/RecordRow';
import { Chevron, foldSummaryClass, LoadFailed } from '../components/ui';
import { usePageMeta } from '../utils/pageMeta';
import RecallViews from '../components/RecallViews';
import { investigationKind, investigationPart, investigationText } from '../utils/investigations';
import { recallDate } from '../utils/recalls';
import { msg, t } from '../i18n';
import { fmtDate } from '../i18n/format';

/** What each step of an investigation is, in NHTSA's order. */
const STEPS: Array<[string, string]> = [
  [
    'DP',
    msg(
      'Someone asked NHTSA to look into a possible defect; it decides whether to open an investigation.',
    ),
  ],
  ['PE', msg('The first look: the complaints, and what the maker says about them.')],
  ['EA', msg('A closer look, with tests: it ends in a recall or is closed.')],
  ['RQ', msg('Whether a recall fixed the problem, or covered every vehicle it should have.')],
];

/** One investigation: what NHTSA is looking into, since when, the models and their pages. */
function InvestigationEntry({ record }: { record: InvestigationFeedItem }) {
  const date = record.closed ?? record.opened;
  return (
    <li className="grid grid-cols-[3.5rem_minmax(0,1fr)] sm:grid-cols-[5rem_minmax(0,1fr)] gap-x-3 sm:gap-x-5 py-4 border-t border-zinc-800">
      <time dateTime={date} className="pt-0.5 text-sm tabular-nums text-zinc-400 leading-snug">
        <span className="block">{fmtDate(date, { month: 'short', day: 'numeric' })}</span>
        <span className="block text-zinc-500">{date.slice(0, 4)}</span>
      </time>
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-white">
          {investigationText(record.subject)}
        </h3>
        <p className="mt-1 text-[13px] text-zinc-400">
          {investigationPart(record.component)} · {investigationKind(record.kind)} {record.id}
          {record.closed ? ` · ${t('opened {date}', { date: recallDate(record.opened) })}` : ''}
          {record.recall ? t(' · led to recall {number}', { number: record.recall }) : ''}
        </p>
        <CoveredModels models={record.models} more={record.moreModels} />
        {record.summary && (
          <details className="group/summary mt-2">
            <summary
              className={`${foldSummaryClass} justify-start min-h-[32px] text-xs text-zinc-500 hover:text-white`}
            >
              {t('What NHTSA says')}
              <Chevron className="w-3 h-3 text-zinc-500 group-open/summary:rotate-180" />
            </summary>
            <p className="mt-1 text-sm text-zinc-300 leading-relaxed max-w-3xl">
              {investigationText(record.summary)}
            </p>
          </details>
        )}
      </div>
    </li>
  );
}

/**
 * NHTSA's defect investigations: those open, newest first, and those closed
 * in the last year with the recalls they led to, each with the models it
 * covers. Most cars sold in Canada are sold in the United States too, and
 * many investigations there end in a recall here.
 */
export default function OpenInvestigations() {
  const [feed, setFeed] = useState<InvestigationFeed | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [make, setMake] = useState('');

  usePageMeta(
    t('Open investigations'),
    t(
      'The possible defects NHTSA is looking into, newest first, with the models they cover, and those closed in the last year with the recalls they led to.',
    ),
  );

  useEffect(() => {
    const controller = new AbortController();
    api
      .getInvestigationFeed({ signal: controller.signal })
      .then(setFeed)
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);

  const makes = useMemo(
    () =>
      [
        ...new Set(
          [...(feed?.open ?? []), ...(feed?.closed ?? [])].flatMap((record) =>
            record.models.map((model) => model.make),
          ),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [feed],
  );
  const ofMake = (list: InvestigationFeedItem[]) =>
    make ? list.filter((record) => record.models.some((model) => model.make === make)) : list;
  const open = ofMake(feed?.open ?? []);
  const closed = ofMake(feed?.closed ?? []);

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader
        title={t('Open investigations')}
        subtitle={t(
          'The possible defects NHTSA, the U.S. safety regulator, is looking into. Most cars sold here are sold there too, and many investigations end in a recall in Canada as well. An investigation is not a finding.',
        )}
      />
      <RecallViews open="investigations" />

      {failed ? (
        <LoadFailed
          message={t('Could not load the investigations.')}
          onRetry={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !feed ? (
        <ol aria-hidden className="border-b border-zinc-800">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="h-28 border-t border-zinc-800 animate-pulse" />
          ))}
        </ol>
      ) : (
        <>
          <div className="-mt-2 mb-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="inline-flex items-center gap-2 text-sm text-zinc-400">
              {t('Make')}
              <select
                value={make}
                onChange={(e) => setMake(e.target.value)}
                className="min-h-[40px] bg-zinc-950 border border-zinc-700 px-2 text-white"
              >
                <option value="">{t('Every make')}</option>
                {makes.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <details className="group/steps text-sm">
              <summary
                className={`${foldSummaryClass} justify-start min-h-[40px] text-zinc-400 hover:text-white`}
              >
                {t('What the steps mean')}
                <Chevron className="w-3 h-3 text-zinc-500 group-open/steps:rotate-180" />
              </summary>
              <dl className="mt-2 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 max-w-3xl text-zinc-300">
                {STEPS.map(([kind, what]) => (
                  <div key={kind} className="contents">
                    <dt className="text-white">{investigationKind(kind)}</dt>
                    <dd className="mb-2 sm:mb-0 text-zinc-400">{t(what)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>

          <section aria-labelledby="open-investigations" className="mb-10">
            <CountHeading
              id="open-investigations"
              title={t('Open')}
              count={open.length}
              tone="warn"
            />
            {open.length ? (
              <ol className="mt-3 border-b border-zinc-800">
                {open.map((record) => (
                  <InvestigationEntry key={record.id} record={record} />
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-zinc-400">{t('None open for this make.')}</p>
            )}
          </section>

          {closed.length > 0 && (
            <section aria-labelledby="closed-investigations">
              <CountHeading
                id="closed-investigations"
                title={t('Closed in the last year')}
                count={closed.length}
              />
              <ol className="mt-3 border-b border-zinc-800">
                {closed.map((record) => (
                  <InvestigationEntry key={record.id} record={record} />
                ))}
              </ol>
            </section>
          )}
        </>
      )}

      <p className="mt-8 text-xs text-zinc-500 leading-relaxed max-w-3xl">
        {t(
          'From NHTSA’s investigation records. Its audits of dealers’ and rental fleets’ paperwork are left out.',
        )}
        {feed?.asOf ? ` ${t('Records as of {date}.', { date: fmtDate(feed.asOf) })}` : ''}{' '}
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
