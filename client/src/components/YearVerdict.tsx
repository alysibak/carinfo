import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ModelOverview, ModelYearSummary } from '../types/car.types';
import { yearVerdict } from '@carinfo/shared/year-verdict';
import { avoidPageOf } from '@carinfo/shared/avoid-path';
import { complaintPart } from '../utils/recalls';
import { areaOfPart } from '@carinfo/shared/problem-areas';
import { t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';
import { newPartNote } from '../utils/yearChanges';

type Tone = 'good' | 'bad' | 'even';

const MARK: Record<Tone, string> = {
  good: 'bg-accent',
  bad: 'bg-amber-300',
  even: 'bg-zinc-500',
};

const TITLE: Record<Tone, string> = {
  good: 'text-accent',
  bad: 'text-amber-300',
  even: 'text-zinc-300',
};

/** A year's own page where it has several versions, else its one car's. */
const yearHref = (overview: ModelOverview, row: ModelYearSummary) =>
  row.configurations >= 2 ? `${overview.path}/${row.year}` : `/car/${row.carId}`;

const complaintsLine = (row: ModelYearSummary) =>
  tp(row.complaints ?? 0, '{count} complaint', '{count} complaints', {
    count: fmtNumber(row.complaints ?? 0),
  });

function Column({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <h3 className={`flex items-center gap-2 text-[13px] font-semibold ${TITLE[tone]}`}>
        <span aria-hidden className={`w-2 h-2 shrink-0 ${MARK[tone]}`} />
        {title}
      </h3>
      <ul className="mt-2 space-y-2">{children}</ul>
    </div>
  );
}

/** Notes in a line, " · " between them. */
function joinNotes(notes: ReactNode[]): ReactNode {
  return notes.filter(Boolean).map((note, i) => (
    <Fragment key={i}>
      {i > 0 ? ' · ' : ''}
      {note}
    </Fragment>
  ));
}

/**
 * "mostly the transmission and drivetrain": the model's years ranked by that
 * part's complaints, where the part has a ranking.
 */
export function PartLink({ part, modelPath }: { part: string; modelPath: string }) {
  const words = t('mostly the {part}', { part: complaintPart(part).toLowerCase() });
  const area = areaOfPart(part);
  if (!area) return <>{words}</>;
  return (
    <Link
      to={`/problems/${area.slug}?model=${modelPath.replace(/^\/models\//, '')}`}
      className="underline underline-offset-4 decoration-zinc-700 hover:text-white hover:decoration-zinc-400"
    >
      {words}
    </Link>
  );
}

function YearItem({ href, year, note }: { href: string; year: number; note: ReactNode }) {
  return (
    <li className="min-w-0">
      <Link
        to={href}
        className="text-xl font-semibold leading-none tabular-nums text-white hover:underline underline-offset-4 decoration-zinc-500"
      >
        {year}
      </Link>
      <span className="block mt-1 text-xs text-zinc-400 leading-snug">{note}</span>
    </li>
  );
}

/**
 * Which year of the model to buy, from its own records: the years with the
 * fewest owner complaints and recalls against its other years, the years to
 * watch out for and what they're about, and the years too new to judge. The
 * rules are shared with the page's server-rendered summary
 * (@carinfo/shared/year-verdict).
 */
export default function YearVerdict({
  overview,
  className = '',
}: {
  overview: ModelOverview;
  className?: string;
}) {
  const verdict = yearVerdict(overview.years, {
    generationStarts: overview.generations.map((generation) => generation.from),
  });
  if (!verdict) return null;
  const { best, avoid, tooNew, weighed, since } = verdict;

  return (
    <section
      aria-labelledby="which-year"
      className={`border border-white/10 bg-black/40 backdrop-blur-sm ${className}`}
    >
      <h2 id="which-year" className="px-4 pt-4 block-title scroll-mt-24">
        {t('Which year to buy')}
      </h2>
      {!best.length && !avoid.length ? (
        <p className="px-4 pt-2 pb-3 text-sm text-zinc-300">
          {since
            ? t(
                'No year since {from} stands out: owners’ complaints are spread evenly over those years.',
                {
                  from: since,
                },
              )
            : t('No year stands out: owners’ complaints are spread evenly over its years.')}
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 border-t border-white/10 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          <Column tone="good" title={t('Best bets')}>
            {best.length ? (
              best.map((row) => (
                <YearItem
                  key={row.year}
                  href={yearHref(overview, row)}
                  year={row.year}
                  note={complaintsLine(row)}
                />
              ))
            ) : (
              <li className="text-sm text-zinc-500">{t('None stands out')}</li>
            )}
          </Column>
          <Column tone="bad" title={t('Watch out for')}>
            {avoid.length ? (
              avoid.map(({ row, firstOfGeneration }) => (
                <YearItem
                  key={row.year}
                  href={yearHref(overview, row)}
                  year={row.year}
                  note={joinNotes([
                    complaintsLine(row),
                    row.complaintPart ? (
                      <PartLink part={row.complaintPart} modelPath={overview.path} />
                    ) : null,
                    firstOfGeneration ? t('first year of a generation') : null,
                    // The part complained of, where it was new that year.
                    newPartNote(row),
                  ])}
                />
              ))
            ) : (
              <li className="text-sm text-zinc-500">{t('None stands out')}</li>
            )}
          </Column>
          <Column tone="even" title={t('Too new to judge')}>
            {tooNew.length ? (
              tooNew.map((row) => (
                <YearItem
                  key={row.year}
                  href={yearHref(overview, row)}
                  year={row.year}
                  note={t('complaints still coming in')}
                />
              ))
            ) : (
              <li className="text-sm text-zinc-500">{t('None')}</li>
            )}
          </Column>
        </div>
      )}
      <p className="px-4 py-3 border-t border-white/10 text-xs text-zinc-500 leading-relaxed">
        {since
          ? t(
              'Owner complaints (NHTSA) and recalls in Canada, against the model’s {count} other years since {from}. Not adjusted for sales.',
              { count: weighed - 1, from: since },
            )
          : t(
              'Owner complaints (NHTSA) and recalls in Canada, against the model’s {count} other years. Not adjusted for sales.',
              { count: weighed - 1 },
            )}{' '}
        {avoid.length > 0 && (
          <>
            <Link
              to={avoidPageOf(overview.path)}
              className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
            >
              {t('Why these years')}
            </Link>
            {' · '}
          </>
        )}
        <Link
          to="/methodology#reading-the-records"
          className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('How this is worked out')}
        </Link>
      </p>
    </section>
  );
}
