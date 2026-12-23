import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as api from '../services/recordsApi';
import { HttpError } from '../services/http';
import type { BestUsedIndex, BestUsedList, BestUsedModel } from '@carinfo/types/best-used.types';
import { PageHeader } from '../components/PageHeader';
import { LoadFailed } from '../components/ui';
import BodyTypeIllustration from '../components/BodyTypeIllustration';
import { usePageMeta } from '../utils/pageMeta';
import { SWIPE_ROW, useChosenInView } from '../utils/swipeRow';
import { msg, t, tp } from '../i18n';
import { fmtDate, fmtMoney, fmtNumber } from '../i18n/format';

/** The bodies with a list, as the address names them, with their titles. */
const BODIES: Array<{ slug: string; label: string; title: string }> = [
  { slug: 'cars', label: msg('Any car'), title: msg('Best used cars under {price}') },
  { slug: 'suvs', label: msg('SUVs'), title: msg('Best used SUVs under {price}') },
  { slug: 'sedans', label: msg('Sedans'), title: msg('Best used sedans under {price}') },
  { slug: 'pickups', label: msg('Pickups'), title: msg('Best used pickups under {price}') },
  {
    slug: 'hatchbacks',
    label: msg('Hatchbacks'),
    title: msg('Best used hatchbacks under {price}'),
  },
  { slug: 'minivans', label: msg('Minivans'), title: msg('Best used minivans under {price}') },
  { slug: 'wagons', label: msg('Wagons'), title: msg('Best used wagons under {price}') },
  { slug: 'coupes', label: msg('Coupes'), title: msg('Best used coupes under {price}') },
];
const BUDGETS = [5000, 10000, 15000, 20000, 25000, 30000];

const slugOf = (body: string, budget: number) => `${body}-under-${budget}`;
const parse = (slug = '') => {
  const match = /^([a-z]+)-under-(\d+)$/.exec(slug);
  return match ? { body: match[1], budget: Number(match[2]) } : undefined;
};

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400';

/** One model: its newest year that fits, what a buyer compares, and its other years that fit. */
function ModelEntry({ model }: { model: BestUsedModel }) {
  const { lead } = model;
  const facts = [
    lead.standing === 'best'
      ? t('one of its best years')
      : t('fewer complaints than its typical year'),
    lead.stars ? t('{count}-star crash rating', { count: lead.stars }) : null,
    lead.lPer100km
      ? t('{value} L/100 km', { value: fmtNumber(lead.lPer100km) })
      : lead.rangeKm
        ? t('{value} km of range', { value: fmtNumber(lead.rangeKm) })
        : null,
    lead.recalls != null
      ? tp(lead.recalls, '{count} recall in Canada', '{count} recalls in Canada', {
          count: fmtNumber(lead.recalls),
        })
      : null,
  ].filter(Boolean);
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] sm:grid-cols-[6rem_minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-4 border-t border-zinc-800">
      <BodyTypeIllustration
        bodyType={lead.bodyStyle}
        className="row-span-2 sm:row-span-1 w-full h-10 opacity-70"
      />
      <div className="min-w-0">
        <Link
          to={lead.path}
          className="text-[15px] font-semibold text-white hover:underline underline-offset-4"
        >
          {lead.year} {model.make} {model.name}
        </Link>
        <p className="mt-0.5 text-[13px] text-zinc-400">{facts.join(' · ')}</p>
        {model.years.length > 1 && (
          <p className="mt-1 text-[13px] text-zinc-500">
            {t('Also')}{' '}
            {model.years.slice(1).map((year, i) => (
              <span key={year.year}>
                {i > 0 ? ', ' : ''}
                <Link
                  to={year.path}
                  className="tabular-nums text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
                >
                  {year.year}
                </Link>{' '}
                <span className="tabular-nums">({fmtMoney(year.from)})</span>
              </span>
            ))}
          </p>
        )}
      </div>
      <div className="col-start-2 sm:col-start-auto sm:text-right">
        <p className="text-[15px] font-semibold tabular-nums text-white">
          {t('from {price}', { price: fmtMoney(lead.from) })}
        </p>
        <Link to={model.avoidPage} className="text-[13px] text-zinc-500 hover:text-white">
          {t('Years to avoid')}
        </Link>
      </div>
    </li>
  );
}

/** Every body at every budget, with how many models each list holds. */
function Lists({ index }: { index: BestUsedIndex }) {
  return (
    <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">{t('Every list, by body and budget')}</caption>
        <thead>
          <tr className="text-left text-[13px] text-zinc-400">
            <th scope="col" className="py-2 pr-4 font-medium">
              {t('Body')}
            </th>
            {index.budgets.map((budget) => (
              <th key={budget} scope="col" className="py-2 px-2 font-medium tabular-nums">
                {t('under {price}', { price: fmtMoney(budget) })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BODIES.filter((body) => index.bodies.includes(body.slug)).map((body) => (
            <tr key={body.slug} className="border-t border-zinc-800">
              <th scope="row" className="py-3 pr-4 text-left font-semibold text-white">
                {t(body.label)}
              </th>
              {index.budgets.map((budget) => {
                const count = index.counts[slugOf(body.slug, budget)] ?? 0;
                return (
                  <td key={budget} className="py-3 px-2 tabular-nums">
                    {count ? (
                      <Link
                        to={`/best-used/${slugOf(body.slug, budget)}`}
                        className="inline-flex min-h-[32px] items-center text-zinc-200 hover:text-white underline underline-offset-4 decoration-zinc-700"
                      >
                        {tp(count, '{count} model', '{count} models', { count: fmtNumber(count) })}
                      </Link>
                    ) : (
                      <span className="text-zinc-600">{t('none')}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Best used cars by budget. A list holds the models whose better years fit
 * the budget, by our estimate of their value: one of the model's best years
 * by owners' complaints, or one with no more than its typical year, never a
 * year to avoid. Newest first; price, crash rating and fuel use shown, not
 * weighed. Without a list chosen, every list, by body and budget.
 */
export default function BestUsed() {
  const { slug } = useParams<{ slug?: string }>();
  const chosen = parse(slug);
  const [index, setIndex] = useState<BestUsedIndex | null>(null);
  const [list, setList] = useState<BestUsedList | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const bodyRow = useRef<HTMLUListElement>(null);
  const budgetRow = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    const done = () => setStatus('ready');
    const failed = (error: unknown) => {
      if ((error as { name?: string })?.name === 'AbortError') return;
      setStatus(error instanceof HttpError && error.status === 404 ? 'missing' : 'error');
    };
    if (slug) {
      api
        .getBestUsed(slug, { signal: controller.signal })
        .then((data) => {
          setList(data);
          done();
        })
        .catch(failed);
    } else {
      api
        .getBestUsedIndex({ signal: controller.signal })
        .then((data) => {
          setIndex(data);
          done();
        })
        .catch(failed);
    }
    return () => controller.abort();
  }, [slug, attempt]);

  const body = BODIES.find((entry) => entry.slug === chosen?.body);
  const title =
    chosen && body
      ? t(body.title, { price: fmtMoney(chosen.budget) })
      : t('Best used cars by budget');
  const subtitle = chosen
    ? t(
        'Each one of its model’s better years by owners’ complaints, never a year to avoid, with an estimated value under {price}. Newest first.',
        { price: fmtMoney(chosen.budget) },
      )
    : t(
        'Used cars, SUVs, pickups and more, by budget: each model’s better years by owners’ complaints against its other years, never a year to avoid.',
      );
  usePageMeta(title, subtitle);
  useChosenInView(bodyRow, chosen?.body ?? '');
  useChosenInView(budgetRow, String(chosen?.budget ?? ''));

  return (
    <div className="page-wrap pt-8 sm:pt-10 pb-16">
      <PageHeader title={title} subtitle={subtitle} />

      {chosen && (
        <nav aria-label={t('Lists')} className="-mt-2 mb-6 space-y-2">
          <ul ref={bodyRow} className={SWIPE_ROW} aria-label={t('Body')}>
            {BODIES.map((entry) => (
              <li key={entry.slug} className="shrink-0">
                <Link
                  to={`/best-used/${slugOf(entry.slug, chosen.budget)}`}
                  aria-current={entry.slug === chosen.body ? 'page' : undefined}
                  className={`chip whitespace-nowrap min-h-[40px] ${entry.slug === chosen.body ? 'chip-on' : ''}`}
                >
                  {t(entry.label)}
                </Link>
              </li>
            ))}
          </ul>
          <ul ref={budgetRow} className={SWIPE_ROW} aria-label={t('Budget')}>
            {BUDGETS.map((budget) => (
              <li key={budget} className="shrink-0">
                <Link
                  to={`/best-used/${slugOf(chosen.body, budget)}`}
                  aria-current={budget === chosen.budget ? 'page' : undefined}
                  className={`chip whitespace-nowrap min-h-[40px] tabular-nums ${budget === chosen.budget ? 'chip-on' : ''}`}
                >
                  {t('under {price}', { price: fmtMoney(budget) })}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {status === 'missing' ? (
        <p className="text-sm text-zinc-400">
          {t('No such list on CarInfo.')}{' '}
          <Link to="/best-used" className={linkClass}>
            {t('Every budget')}
          </Link>
        </p>
      ) : status === 'error' ? (
        <LoadFailed
          message={t('Could not load the records.')}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : status === 'loading' ? (
        <div aria-hidden className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-20 border-t border-zinc-800 animate-pulse" />
          ))}
        </div>
      ) : chosen && list ? (
        <div className="max-w-4xl">
          {list.models.length ? (
            <>
              <p className="text-sm text-zinc-400" role="status">
                {list.total > list.models.length
                  ? t('The {shown} newest of {count} models.', {
                      shown: list.models.length,
                      count: fmtNumber(list.total),
                    })
                  : tp(list.total, '{count} model', '{count} models', {
                      count: fmtNumber(list.total),
                    })}
              </p>
              <ol className="mt-3 border-b border-zinc-800">
                {list.models.map((model) => (
                  <ModelEntry key={model.modelPath} model={model} />
                ))}
              </ol>
            </>
          ) : (
            <p className="text-sm text-zinc-400">
              {t('None on file at this budget.')}{' '}
              {chosen.budget < BUDGETS[BUDGETS.length - 1] && (
                <Link
                  to={`/best-used/${slugOf(chosen.body, BUDGETS[BUDGETS.indexOf(chosen.budget) + 1])}`}
                  className={linkClass}
                >
                  {t('Try {price}', {
                    price: fmtMoney(BUDGETS[BUDGETS.indexOf(chosen.budget) + 1]),
                  })}
                </Link>
              )}
            </p>
          )}
          <p className="mt-8 text-xs text-zinc-500 leading-relaxed">
            {t(
              'Values are our estimates for an average example in Ontario, not listings: mileage, condition and history move them a lot. A model is weighed against its own other years only, never against another model: they sold in different numbers. Check a car’s VIN and history before you buy.',
            )}
            {list.asOf ? ` ${t('Records as of {date}.', { date: fmtDate(list.asOf) })}` : ''}{' '}
            <Link to="/best-used" className={linkClass}>
              {t('Every budget')}
            </Link>
            {' · '}
            <Link to="/methodology#reading-the-records" className={linkClass}>
              {t('How this is worked out')}
            </Link>
          </p>
        </div>
      ) : index ? (
        <div className="max-w-4xl">
          <Lists index={index} />
          <p className="mt-8 text-xs text-zinc-500 leading-relaxed">
            {t(
              'Values are our estimates for an average example in Ontario, not listings. A model is weighed against its own other years only.',
            )}{' '}
            <Link to="/years-to-avoid" className={linkClass}>
              {t('Years to avoid')}
            </Link>
          </p>
        </div>
      ) : null}
    </div>
  );
}
