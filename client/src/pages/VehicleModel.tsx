import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { VehicleKindSlug } from '@carinfo/shared/vehicle-kinds';
import * as api from '../services/api';
import type { VehicleComplaintYear, VehicleModelPage } from '../types/vehicle.types';
import Breadcrumbs from '../components/Breadcrumbs';
import RecallItem from '../components/RecallItem';
import { CountHeading } from '../components/RecordRow';
import VehicleSources from '../components/VehicleSources';
import { ErrorState } from '../components/ui';
import { LoadingScreen } from '../components/LoadingScreen';
import { useFetched } from '../hooks/useFetched';
import { KIND_COPY, modelName, yearSpan } from '../utils/vehicleKinds';
import { complaintPart } from '../utils/recalls';
import { usePageMeta, useNoIndex } from '../utils/pageMeta';
import { recallNumbers, useWatchedVehiclesStore, watchKey } from '../stores/watchedVehiclesStore';
import { fmtNumber } from '../i18n/format';
import { t, tp } from '../i18n';

const CANADA_RECALLS = 'https://recalls-rappels.canada.ca/en';
const NHTSA_LOOKUP = 'https://www.nhtsa.gov/recalls';
/** Recalls listed before "Show all". */
const SHOWN = 8;

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500';

/** "2014–2016, 2019": a recall's model years as runs. */
function yearRuns(years: number[]): string {
  const runs: Array<[number, number]> = [];
  for (const year of years) {
    const run = runs.at(-1);
    if (run && year === run[1] + 1) run[1] = year;
    else runs.push([year, year]);
  }
  return runs.map(([from, to]) => yearSpan(from, to)).join(', ');
}

/**
 * Every year from the first on file to the last, the one shown marked, each
 * a link to its own page with its recalls counted: a year with none says so.
 */
function YearStrip({
  page,
  year,
  made,
}: {
  page: VehicleModelPage;
  year: number | null;
  made: boolean;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const counts = new Map(page.years.map((y) => [y.year, y]));
  const years = Array.from({ length: page.last - page.first + 1 }, (_, i) => page.first + i);

  // On a phone the strip scrolls sideways: the year shown is brought into view.
  useEffect(() => {
    const row = strip.current;
    const chip = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !chip) return;
    row.scrollLeft = chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2;
  }, [year, page.path]);

  const chipClass = (on: boolean) =>
    `flex flex-col items-center justify-center shrink-0 min-w-[72px] h-14 px-2.5 border text-sm tabular-nums whitespace-nowrap transition-colors ${
      on
        ? 'border-accent/70 bg-accent/10 text-accent'
        : 'border-zinc-800 text-zinc-200 hover:border-zinc-500 hover:text-white'
    }`;

  return (
    <nav aria-label={made ? t('Year made') : t('Model year')} className="mt-6">
      <p className="field-label mb-2">{made ? t('Year made') : t('Model year')}</p>
      <div
        ref={strip}
        className="-mx-4 px-4 sm:mx-0 sm:px-0 flex sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible scrollbar-none overscroll-x-contain"
      >
        <Link
          to={page.path}
          aria-current={year == null ? 'page' : undefined}
          className={chipClass(year == null)}
        >
          <span className="font-semibold">{t('All')}</span>{' '}
          <span className="text-[11px] text-zinc-400">
            {tp(page.recalls.length, '{count} recall', '{count} recalls')}
          </span>
        </Link>
        {years.map((y) => {
          const count = counts.get(y);
          const on = y === year;
          return (
            <Link
              key={y}
              to={`${page.path}/${y}`}
              aria-current={on ? 'page' : undefined}
              className={chipClass(on)}
            >
              <span className="font-semibold">{y}</span>
              {/* Read as it is seen: "2014 2 recalls", "2013 none". The space
                  takes no room between flex items. */}{' '}
              <span
                className={`text-[11px] ${count?.recalls ? 'text-amber-300' : 'text-zinc-500'}`}
              >
                {count?.recalls
                  ? tp(count.recalls, '{count} recall', '{count} recalls')
                  : t('none')}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function sumComplaints(years: VehicleComplaintYear[]): VehicleComplaintYear {
  const parts = new Map<string, number>();
  const total = { complaints: 0, crashes: 0, fires: 0, injuries: 0, deaths: 0 };
  for (const year of years) {
    total.complaints += year.complaints;
    total.crashes += year.crashes;
    total.fires += year.fires;
    total.injuries += year.injuries;
    total.deaths += year.deaths;
    for (const [part, n] of year.parts) parts.set(part, (parts.get(part) ?? 0) + n);
  }
  return { ...total, parts: [...parts].sort((a, b) => b[1] - a[1]).slice(0, 5) };
}

function Complaints({
  page,
  year,
  name,
}: {
  page: VehicleModelPage;
  year: number | null;
  name: string;
}) {
  const byYear = page.complaints ?? {};
  const summary =
    year != null
      ? byYear[String(year)]
      : Object.keys(byYear).length
        ? sumComplaints(Object.values(byYear))
        : undefined;
  const count = summary?.complaints ?? 0;
  const yearRows = Object.entries(byYear)
    .map(([y, s]) => [Number(y), s.complaints] as const)
    .sort((a, b) => a[0] - b[0]);
  const most = Math.max(1, ...yearRows.map(([, n]) => n));
  const mostPart = summary?.parts[0]?.[1] ?? 1;

  return (
    <div className="min-w-0">
      <CountHeading title={t('Owner complaints')} count={count} />
      <p className="text-[13px] text-zinc-400 mt-1 mb-3">
        {count === 0
          ? t('None on file with NHTSA for the {name}.', { name })
          : t('Filed with NHTSA in the United States, where the same models are sold.')}
      </p>
      {summary && count > 0 && (
        <>
          {(summary.crashes > 0 ||
            summary.fires > 0 ||
            summary.injuries > 0 ||
            summary.deaths > 0) && (
            <p className="text-sm text-zinc-300 mb-3 tabular-nums">
              {[
                summary.crashes ? tp(summary.crashes, '{count} crash', '{count} crashes') : null,
                summary.fires ? tp(summary.fires, '{count} fire', '{count} fires') : null,
                summary.injuries
                  ? tp(summary.injuries, '{count} injury', '{count} injuries')
                  : null,
                summary.deaths ? tp(summary.deaths, '{count} death', '{count} deaths') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          {summary.parts.length > 0 && (
            <>
              <h3 className="text-xs text-zinc-500 mb-1.5">{t('Parts complained of most')}</h3>
              <ul className="space-y-1.5 mb-5">
                {summary.parts.map(([part, n]) => (
                  <li key={part} className="text-sm">
                    <span className="flex justify-between gap-3">
                      <span className="text-zinc-300 min-w-0">{complaintPart(part)}</span>
                      <span className="text-zinc-400 tabular-nums">{fmtNumber(n)}</span>
                    </span>
                    <span aria-hidden className="block h-1 mt-1 bg-zinc-900">
                      <span
                        className="block h-full bg-zinc-500"
                        style={{ width: `${(100 * n) / mostPart}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {year == null && yearRows.length > 1 && (
            <>
              <h3 className="text-xs text-zinc-500 mb-1.5">{t('By model year')}</h3>
              <ul className="space-y-0.5">
                {yearRows.map(([y, n]) => (
                  <li key={y}>
                    <Link
                      to={`${page.path}/${y}`}
                      className="group grid grid-cols-[3rem_1fr_3.5rem] items-center gap-2 min-h-[28px] text-[13px] tabular-nums"
                    >
                      <span className="text-zinc-400 group-hover:text-white">{y}</span>
                      <span aria-hidden className="h-2 bg-zinc-900">
                        <span
                          className="block h-full bg-zinc-600 group-hover:bg-zinc-300"
                          style={{ width: `${(100 * n) / most}%` }}
                        />
                      </span>
                      <span className="text-right text-zinc-300">{fmtNumber(n)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {page.filedAs && (
        <p className="text-xs text-zinc-500 mt-4">
          {t('Filed with NHTSA as: {names}.', { names: page.filedAs.join(', ') })}
        </p>
      )}
    </div>
  );
}

function BeforeYouBuy({ kind, make }: { kind: VehicleKindSlug; make: string }) {
  const steps =
    kind === 'car-seats'
      ? [
          t(
            'The model number and the date it was made are on a label on the seat: match them to the recall.',
          ),
          t('Register the seat with {make} to be told of a recall.', { make }),
          t('Ask {make} for the free fix a recall offers before you use a recalled seat.', {
            make,
          }),
        ]
      : kind === 'tires'
        ? [
            t(
              'The DOT code on the sidewall ends in the week and year the tire was made: 1722 is the 17th week of 2022.',
            ),
            t('A recall names the sizes and the dates it takes in: match both to your tires.'),
            t('A dealer for {make} replaces recalled tires for free.', { make }),
          ]
        : [
            t('Ask the seller for the dealer’s record of each recall’s repair.'),
            t('Or ask a {make} dealer to check the VIN: they see the recalls still open on it.', {
              make,
            }),
            t('A recall’s repair is free, whoever owns the vehicle now.'),
          ];
  return (
    <section
      aria-labelledby="vehicle-before"
      className="mt-10 border border-zinc-800 bg-zinc-950 p-4 sm:p-6 max-w-3xl"
    >
      <h2 id="vehicle-before" className="block-title mb-3">
        {kind === 'car-seats' || kind === 'tires' ? t('Check yours') : t('Before you buy')}
      </h2>
      <ol className="space-y-2 text-sm text-zinc-300 list-decimal pl-5 marker:text-zinc-500">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="mt-4 text-sm">
        <a href={CANADA_RECALLS} target="_blank" rel="noreferrer" className={linkClass}>
          {t('Search Transport Canada’s recalls')}
        </a>
        {kind !== 'car-seats' && kind !== 'tires' && (
          <>
            {' · '}
            <a href={NHTSA_LOOKUP} target="_blank" rel="noreferrer" className={linkClass}>
              {t('Look up a VIN with NHTSA')}
            </a>
          </>
        )}
      </p>
    </section>
  );
}

/**
 * Watch the model, or the year in view, for recalls: kept on this device. A
 * recall added since is marked new here and on the page of every kind.
 */
function WatchButton({
  page,
  kind,
  year,
}: {
  page: VehicleModelPage;
  kind: VehicleKindSlug;
  year: number | null;
}) {
  const key = watchKey({ path: page.path, ...(year ? { year } : {}) });
  const watched = useWatchedVehiclesStore((s) => s.items.some((i) => watchKey(i) === key));
  const watch = useWatchedVehiclesStore((s) => s.watch);
  const unwatch = useWatchedVehiclesStore((s) => s.unwatch);
  const name = `${year ? `${year} ` : ''}${page.make.name} ${modelName(page.name)}`;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
      <button
        type="button"
        aria-pressed={watched}
        onClick={() =>
          watched
            ? unwatch(key)
            : watch({
                path: page.path,
                ...(year ? { year } : {}),
                kind,
                make: page.make.name,
                name: page.name,
                seen: recallNumbers(page.recalls, year ?? undefined),
              })
        }
        className={`chip min-h-[44px] px-4 ${watched ? 'chip-on' : ''}`}
      >
        {watched
          ? t('✓ Watching for new recalls')
          : t('Watch the {name} for new recalls', { name })}
      </button>
      {watched && (
        <Link
          to="/vehicles"
          className="text-xs text-zinc-400 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('Kept on this device: a new one shows on Motorcycles, RVs and more')}
        </Link>
      )}
    </div>
  );
}

function Missing({
  title,
  backTo,
  backLabel,
}: {
  title: string;
  backTo: string;
  backLabel: string;
}) {
  useNoIndex();
  return (
    <ErrorState
      title={title}
      message={t('Nothing by that name is on file.')}
      backTo={backTo}
      backLabel={backLabel}
    />
  );
}

/**
 * One model past the cars: every recall Transport Canada has on file for it,
 * newest first, each with the model years it takes in, and NHTSA's owner
 * complaints by year. A year's address narrows both to that year, and a
 * year with nothing on file says so.
 */
export default function VehicleModel({ kind }: { kind: VehicleKindSlug }) {
  const {
    make = '',
    model = '',
    year: yearText,
  } = useParams<{
    make: string;
    model: string;
    year?: string;
  }>();
  const copy = KIND_COPY[kind];
  const {
    data: page,
    status,
    retry,
  } = useFetched(`${kind}/${make}/${model}`, () => api.getVehicleModel(kind, make, model));
  const [showAll, setShowAll] = useState(false);
  const year = yearText && /^\d{4}$/.test(yearText) ? Number(yearText) : null;
  useEffect(() => setShowAll(false), [year, page?.path]);

  // Recalls added since a watch of this model, or of this year, last looked:
  // marked new on this visit, then noted as seen.
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!page) return;
    const store = useWatchedVehiclesStore.getState();
    const found = new Set<string>();
    for (const item of store.items) {
      if (item.path !== page.path || (item.year != null && item.year !== year)) continue;
      const numbers = recallNumbers(page.recalls, item.year);
      for (const number of numbers) if (!item.seen.includes(number)) found.add(number);
      store.markSeen(watchKey(item), numbers);
    }
    setFresh(found);
  }, [page, year]);

  const fullName = page ? `${page.make.name} ${modelName(page.name)}` : '';
  const named = page ? (year ? `${year} ${fullName}` : fullName) : '';
  const recalls = useMemo(
    () => (page ? (year ? page.recalls.filter((r) => r.years.includes(year)) : page.recalls) : []),
    [page, year],
  );
  usePageMeta(
    page ? t('{name} recalls in Canada', { name: named }) : undefined,
    page
      ? year
        ? tp(
            recalls.length,
            '{count} recall in Canada for the {name}, from Transport Canada, and owner complaints to NHTSA.',
            '{count} recalls in Canada for the {name}, from Transport Canada, and owner complaints to NHTSA.',
            { name: named },
          )
        : tp(
            recalls.length,
            '{count} recall in Canada for the {name}, {years}, from Transport Canada, and owner complaints to NHTSA.',
            '{count} recalls in Canada for the {name}, {years}, from Transport Canada, and owner complaints to NHTSA.',
            { name: named, years: yearSpan(page.first, page.last) },
          )
      : undefined,
  );

  if (status === 'loading') return <LoadingScreen label={t('Loading')} />;
  if (status === 'missing') {
    return (
      <Missing
        title={t('Model not found')}
        backTo={`/${kind}/${make}`}
        backLabel={t('Every model of this make')}
      />
    );
  }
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
  if (yearText && (year == null || year < page.first || year > page.last)) {
    return (
      <Missing
        title={t('Year not on file')}
        backTo={page.path}
        backLabel={t('Every year of the {name}', { name: fullName })}
      />
    );
  }

  const shown = showAll ? recalls : recalls.slice(0, SHOWN);
  const complaints = kind !== 'car-seats' && kind !== 'tires';

  return (
    <div className="bg-black text-white pb-12">
      <div className="page-wrap pt-6 sm:pt-8">
        <Breadcrumbs
          className="mb-2"
          items={[
            { label: t('Motorcycles, RVs and more'), to: '/vehicles' },
            { label: t(copy.title), to: `/${kind}` },
            { label: page.make.name, to: page.make.path },
            ...(year
              ? [{ label: modelName(page.name), to: page.path }, { label: String(year) }]
              : [{ label: modelName(page.name) }]),
          ]}
        />
        <h1 className="page-title">{named}</h1>
        <p className="mt-2 text-sm text-zinc-400 tabular-nums">
          {[
            tp(page.recalls.length, '{count} recall in Canada', '{count} recalls in Canada'),
            copy.made
              ? t('made {years}', { years: yearSpan(page.first, page.last) })
              : t('model years {years}', { years: yearSpan(page.first, page.last) }),
            page.aka?.length ? t('codes {codes}', { codes: page.aka.join(', ') }) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>

        <WatchButton page={page} kind={kind} year={year} />

        <YearStrip page={page} year={year} made={!!copy.made} />

        <section
          id="recalls"
          className={`mt-8 grid grid-cols-1 gap-x-10 gap-y-10 ${complaints ? 'md:grid-cols-2' : 'max-w-3xl'}`}
        >
          <div className="min-w-0">
            <CountHeading title={t('Recalls in Canada')} count={recalls.length} tone="warn" />
            <p className="text-[13px] text-zinc-400 mt-1 mb-3">
              {recalls.length > 0
                ? year
                  ? t('Each takes in the {year} {name}.', { year, name: fullName })
                  : t('Newest first, each with the years it takes in.')
                : year
                  ? t('None on file for the {name}.', { name: named })
                  : t('None on file.')}
            </p>
            {shown.length > 0 && (
              <ol>
                {shown.map((recall) => (
                  <RecallItem
                    key={recall.number}
                    recall={recall}
                    makerName={page.make.name}
                    flag={
                      fresh.has(recall.number) ? (
                        <span className="ml-2 align-middle text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                          {t('New')}
                        </span>
                      ) : null
                    }
                    extra={
                      <>
                        {' · '}
                        {copy.made
                          ? t('made {years}', { years: yearRuns(recall.years) })
                          : t('{years} models', { years: yearRuns(recall.years) })}
                        {recall.sizes?.length
                          ? ` · ${recall.sizes.slice(0, 4).join(', ')}${recall.sizes.length > 4 ? '…' : ''}`
                          : ''}
                      </>
                    }
                  />
                ))}
              </ol>
            )}
            {recalls.length > SHOWN && (
              <button
                type="button"
                onClick={() => setShowAll((all) => !all)}
                className={`mt-1 min-h-[44px] text-sm ${linkClass}`}
              >
                {showAll ? t('Show fewer') : t('Show all {count}', { count: recalls.length })}
              </button>
            )}
          </div>
          {complaints && <Complaints page={page} year={year} name={named} />}
        </section>

        <BeforeYouBuy kind={kind} make={page.make.name} />

        {page.siblings.length > 0 && (
          <section className="mt-10" aria-labelledby="vehicle-siblings">
            <h2 id="vehicle-siblings" className="eyebrow mb-3">
              {t('Other {make} models', { make: page.make.name })}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {page.siblings.map((sibling) => (
                <li key={sibling.path}>
                  <Link to={sibling.path} className="chip">
                    {modelName(sibling.name)}
                    <span className="ml-2 text-xs text-zinc-500 tabular-nums">
                      {fmtNumber(sibling.recalls)}
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <Link to={page.make.path} className="btn-ghost min-h-[36px] text-[13px]">
                  {t('Every {make} model →', { make: page.make.name })}
                </Link>
              </li>
            </ul>
          </section>
        )}

        <VehicleSources newest={page.newest} complaints={complaints} className="mt-10" />
      </div>
    </div>
  );
}
