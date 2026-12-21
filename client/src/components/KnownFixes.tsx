import type { CarDashboard, ServiceBulletin } from '../types/car.types';
import RecordRow, { CountHeading } from './RecordRow';
import { Chevron, foldSummaryClass } from './ui';
import { bulletinGroups, bulletinReading } from '../utils/bulletins';
import { complaintPart, recallDate } from '../utils/recalls';
import { t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';

const NHTSA_LOOKUP = 'https://www.nhtsa.gov/recalls';
const CAMVAP = 'https://www.camvap.ca/';

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500';

function BulletinItem({ bulletin, names }: { bulletin: ServiceBulletin; names: string[] }) {
  const { headline, rest } = bulletinReading(bulletin, names);
  return (
    <RecordRow
      title={headline}
      flag={
        // Said once: "Warranty extension: A/C condenser" needs no flag saying so.
        bulletin.kind && !/warrant|coverage|campaign|program/i.test(headline) ? (
          <span className="text-accent font-normal">
            {bulletin.kind === 'warranty' ? t(' · warranty extended') : t(' · free repair')}
          </span>
        ) : null
      }
      meta={[
        bulletin.kind && bulletin.parts[0] ? complaintPart(bulletin.parts[0]) : null,
        bulletin.date ? recallDate(bulletin.date) : null,
        bulletin.number ? t('bulletin {number}', { number: bulletin.number }) : null,
        /^\d+$/.test(bulletin.id) ? t('NHTSA item {id}', { id: bulletin.id }) : null,
      ]
        .filter(Boolean)
        .join(' · ')}
    >
      {rest ? (
        <p>{rest}</p>
      ) : (
        <p className="text-xs text-zinc-500">
          {t('NHTSA’s summary says no more; a dealer has the full bulletin.')}
        </p>
      )}
    </RecordRow>
  );
}

/**
 * One part's bulletins: its name and how many bulletins name it, the
 * bulletins themselves a tap away. NHTSA's summaries break off mid-sentence,
 * so their first lines, six to a page, said little and ran a screen.
 */
function PartBulletins({
  part,
  count,
  items,
  names,
}: {
  part: string;
  count: number;
  items: ServiceBulletin[];
  names: string[];
}) {
  return (
    <details className="group/part min-w-0 border-t border-zinc-900">
      <summary className={`${foldSummaryClass} min-h-[44px] text-sm hover:bg-zinc-950 -mx-2 px-2`}>
        <span className="text-zinc-200">{complaintPart(part)}</span>
        <span className="ml-auto text-xs text-zinc-500 tabular-nums">
          {tp(count, '{count} bulletin mentions it', '{count} bulletins mention it', {
            count: fmtNumber(count),
          })}
        </span>
        <Chevron className="w-3.5 h-3.5 shrink-0 text-zinc-500 group-hover/part:text-white group-open/part:rotate-180" />
      </summary>
      <ol className="pl-3 border-l border-zinc-800 mb-3">
        {items.map((b) => (
          <BulletinItem key={b.id} bulletin={b} names={names} />
        ))}
      </ol>
    </details>
  );
}

/**
 * The makers' service bulletins for the model year: their repair
 * instructions to dealers for problems they know about. Any warranty
 * extension or free repair program comes first, then the newest bulletins on
 * the parts owners complain about most, matched by their words: NHTSA's
 * file gives a short summary each, and names no part or date. A bulletin is
 * not a recall, which is said.
 */
export default function KnownFixes({ dashboard }: { dashboard: CarDashboard }) {
  const { bulletins, car, complaints } = dashboard;
  if (!bulletins) return null;
  const names = [car.make, dashboard.modelPage?.label.replace(car.make, '').trim() ?? car.model];
  const { programs, fromComplaints, byPart, otherParts } = bulletinGroups(
    bulletins,
    complaints?.parts.map(([part]) => part),
  );
  // CAMVAP takes a car in its current model year or the four before.
  const recent = car.year >= new Date().getFullYear() - 4;

  return (
    <section id="fixes" className="border-b border-zinc-900 scroll-mt-32">
      <div className="page-wrap-wide section-y-tight">
        <CountHeading title={t('Known fixes')} count={bulletins.total} />
        <p className="text-[13px] text-zinc-400 mt-1 mb-4 max-w-3xl">
          {t(
            'Repair instructions the maker sent its dealers. Not a recall: free only under warranty or a maker’s program.',
          )}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
          {programs.length > 0 && (
            <div className="min-w-0 md:col-span-2">
              <h3 className="text-sm font-semibold text-white">
                {t('Warranty extensions and free repairs')}
              </h3>
              <ol className="mt-2">
                {programs.map((b) => (
                  <BulletinItem key={b.id} bulletin={b} names={names} />
                ))}
              </ol>
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                {t(
                  'U.S. programs: ask a Canadian dealer if they apply here, and if this car had the work.',
                )}
              </p>
            </div>
          )}

          {byPart.length > 0 && (
            <div className="min-w-0 md:col-span-2">
              <h3 className="text-sm font-semibold text-white">
                {fromComplaints
                  ? t('On the parts owners complain about most')
                  : t('On the parts with the most bulletins')}
              </h3>
              <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-x-10">
                {byPart.map((group) => (
                  <PartBulletins key={group.part} {...group} names={names} />
                ))}
              </div>
            </div>
          )}
        </div>

        {otherParts.length > 0 && (
          <p className="text-[13px] text-zinc-400 mt-5 leading-relaxed">
            {t('Bulletins also mention: {parts}.', {
              parts: otherParts
                .slice(0, 6)
                .map(
                  ([part, count]) => `${complaintPart(part).toLowerCase()} (${fmtNumber(count)})`,
                )
                .join(', '),
            })}
          </p>
        )}

        {recent && (
          <p className="text-[13px] text-zinc-300 mt-5 max-w-3xl leading-relaxed border-l-2 border-accent/60 pl-3">
            {t(
              'A defect the maker won’t fix? CAMVAP, Canada’s free arbitration plan, settles it for this model year or the four before, under 160,000 km.',
            )}{' '}
            <a href={CAMVAP} target="_blank" rel="noreferrer" className={linkClass}>
              {t('Check if it qualifies')}
            </a>
          </p>
        )}

        <p className="text-xs text-zinc-500 mt-5 leading-relaxed">
          {t('Source:')}{' '}
          <a href={NHTSA_LOOKUP} target="_blank" rel="noreferrer" className={linkClass}>
            NHTSA
          </a>{' '}
          {t('(U.S.), matched to parts by their words. Look one up by its item number')}
          {dashboard.recordDates?.bulletins
            ? t('; as of {date}.', { date: recallDate(dashboard.recordDates.bulletins) })
            : '.'}
        </p>
      </div>
    </section>
  );
}
