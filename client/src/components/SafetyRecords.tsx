import { useState } from 'react';
import { Link } from 'react-router-dom';
import { areaOfPart } from '@carinfo/shared/problem-areas';
import type { CarDashboard } from '../types/car.types';
import { ordinal } from '@carinfo/shared/theft';
import ComplaintKm from './ComplaintKm';
import Investigations from './Investigations';
import { CountHeading } from './RecordRow';
import RecallItem from './RecallItem';
import { Chevron, foldSummaryClass } from './ui';
import { complaintPart, recallDate } from '../utils/recalls';
import { powertrainNames, splitRecalls } from '@carinfo/shared/recall-scope';
import type { CanadianRecall } from '../types/car.types';
import { t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';
import { wording } from '../i18n/wording';
import { CANADA_RECALLS, inPageLanguage } from '../config/officialLinks';

const NHTSA_LOOKUP = 'https://www.nhtsa.gov/recalls';
const SHOWN = 3;
/** Model years this recent have not had time to go far: about 20,000 km a year in Canada. */
const RECENT_YEARS = 5;

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500';

/**
 * Where a year stands among its model's by complaints: "The most of the Honda
 * CR-V's 31 years on file", "3rd most of…", or from the middle down, "Fewer
 * than 29 of the Honda Civic's 33 years on file". A recent year has had less
 * time for owners to complain, which is said.
 */
function rankSentence(
  rank: { position: number; of: number },
  model = 'model',
  year?: number,
): string {
  const { position, of } = rank;
  const where =
    position === 1
      ? t('The most of the {model}’s {of} years on file.', { model, of })
      : position === of
        ? t('The fewest of the {model}’s {of} years on file.', { model, of })
        : position <= of / 2
          ? t('{ordinal} most of the {model}’s {of} years on file.', {
              ordinal: ordinal(position, wording),
              model,
              of,
            })
          : t('Fewer than {count} of the {model}’s {of} years on file.', {
              count: position - 1,
              model,
              of,
            });
  const recent = year != null && year >= new Date().getFullYear() - 2 && position > 1;
  return recent ? `${where} ${t('A recent year has had less time for complaints.')}` : where;
}

function CarRecall({ recall, forOther }: { recall: CanadianRecall; forOther?: string }) {
  return (
    <RecallItem
      recall={recall}
      flag={
        forOther ? (
          <span className="text-zinc-400 font-normal">
            {t(' · {powertrain} only', { powertrain: forOther })}
          </span>
        ) : null
      }
    />
  );
}

/**
 * A part's ranking from a car's page: the model's own years ranked by it,
 * which says whether this year's complaints about it stand out; cars of its
 * shape where the model has no page.
 */
function problemHref(slug: string, bodyStyle: string, modelPath?: string): string {
  const model = modelPath?.replace(/^\/models\//, '');
  return `/problems/${slug}?${model ? `model=${model}` : `body=${bodyStyle}`}`;
}

/**
 * Transport Canada's recalls, NHTSA's owner complaints and its defect
 * investigations for the car's model year, each with the identifiers the
 * government knows it by. Shown only where
 * the government's records for the model are matched to the site's: "no
 * recalls listed" from a model whose name never matched would be false.
 */
export default function SafetyRecords({
  dashboard,
  name,
  part,
}: {
  dashboard: CarDashboard;
  /** "2018 Toyota Camry". */
  name: string;
  /**
   * What owners complain of (with NHTSA's investigations), under Problems; or
   * the recalls, under Safety with the crash tests.
   */
  part?: 'complaints' | 'recalls';
}) {
  const { car, recalls, complaints, investigations } = dashboard;
  const [showAll, setShowAll] = useState(false);
  // Both, one after the other, where a page has no chapters to put them in.
  if (!part) {
    return (
      <>
        <SafetyRecords dashboard={dashboard} name={name} part="recalls" />
        <SafetyRecords dashboard={dashboard} name={name} part="complaints" />
      </>
    );
  }
  if (part === 'recalls' ? !recalls : !complaints && !investigations) return null;
  // The RAV4 Prime's recalls are filed under every 2021 RAV4: listed apart.
  const { applies, other: others } = splitRecalls(recalls ?? [], {
    fuelType: car.engine.fuelType,
    mildHybrid: car.engine.mildHybrid,
  });
  const shown = showAll ? applies : applies.slice(0, SHOWN);
  const mostParts = complaints?.parts[0]?.[1] ?? 0;

  if (part === 'recalls') {
    return (
      <section id="recalls" className="border-b border-zinc-900 scroll-mt-32">
        <div className="page-wrap-wide section-y-tight">
          <div className="min-w-0 max-w-3xl">
            <CountHeading title={t('Recalls in Canada')} count={applies.length} tone="warn" />
            <p className="text-[13px] text-zinc-400 mt-1 mb-3">
              {applies.length > 0
                ? t('Check the VIN with the maker to see if the work was done.')
                : t('None listed for this version of the {name}.', { name })}
            </p>
            {shown.length > 0 && (
              <ol>
                {shown.map((recall) => (
                  <CarRecall key={recall.number} recall={recall} />
                ))}
              </ol>
            )}
            {applies.length > SHOWN && (
              <button
                type="button"
                onClick={() => setShowAll((all) => !all)}
                className={`mt-1 min-h-[44px] text-sm ${linkClass}`}
              >
                {showAll ? t('Show fewer') : t('Show all {count}', { count: applies.length })}
              </button>
            )}
            {others.length > 0 && (
              <details className="mt-2 border-t border-zinc-900 pt-1 group/other">
                <summary
                  className={`${foldSummaryClass} py-2.5 text-[13px] text-zinc-400 hover:text-white`}
                >
                  <span>
                    {t('{count} more for {powertrains} only', {
                      count: others.length,
                      powertrains: [
                        ...new Set(others.map((o) => powertrainNames(o.powertrains, wording))),
                      ].join(t(' or ')),
                    })}
                  </span>
                  <Chevron className="w-3.5 h-3.5 text-zinc-500 group-open/other:rotate-180" />
                </summary>
                <ol>
                  {others.map(({ recall, powertrains }) => (
                    <CarRecall
                      key={recall.number}
                      recall={recall}
                      forOther={powertrainNames(powertrains, wording)}
                    />
                  ))}
                </ol>
              </details>
            )}
            <p className="text-xs text-zinc-500 mt-3 leading-relaxed">
              <a
                href={inPageLanguage(CANADA_RECALLS)}
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                {t('Transport Canada')}
              </a>
              {dashboard.recordDates?.recalls &&
                t(', as of {date}', { date: recallDate(dashboard.recordDates.recalls) })}
              {t('. Contains information licensed under the Open Government Licence – Canada.')}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="complaints" className="border-b border-zinc-900 scroll-mt-32">
      <div className="page-wrap-wide section-y-tight grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10">
        {complaints && (
          <div className="min-w-0">
            <CountHeading title={t('Owner complaints')} count={complaints.complaints} />
            <p className="text-[13px] text-zinc-400 mt-1 mb-3">
              {complaints.complaints === 0
                ? t('None on file with NHTSA for the {name}.', { name })
                : dashboard.complaintRank
                  ? rankSentence(dashboard.complaintRank, dashboard.modelPage?.label, car.year)
                  : t('Most complained-about parts:')}
            </p>
            {complaints.complaints > 0 && (
              <>
                {complaints.parts.length > 0 && (
                  <ul className="space-y-2.5" aria-label={t('Parts complained of most')}>
                    {complaints.parts.map(([part, count]) => (
                      <li key={part}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          {/* A part with a problems page opens it: how this compares with every
                              other model year of its shape. */}
                          {areaOfPart(part) ? (
                            <Link
                              to={problemHref(
                                areaOfPart(part)!.slug,
                                car.bodyStyle,
                                dashboard.modelPage?.path,
                              )}
                              className="text-zinc-300 min-w-0 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400"
                            >
                              {complaintPart(part)}
                            </Link>
                          ) : (
                            <span className="text-zinc-300 min-w-0">{complaintPart(part)}</span>
                          )}
                          <span className="text-white font-semibold tabular-nums shrink-0">
                            {fmtNumber(count)}
                          </span>
                        </div>
                        <div className="h-1 bg-zinc-900 mt-1" aria-hidden>
                          <div
                            className="h-full bg-zinc-400"
                            style={{ width: `${Math.max(4, (100 * count) / mostParts)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {(complaints.crashes > 0 || complaints.fires > 0 || complaints.injuries > 0) && (
                  <p className="text-xs text-zinc-400 mt-4 tabular-nums">
                    {[
                      complaints.crashes > 0 &&
                        t('{count} reporting a crash', {
                          count: fmtNumber(complaints.crashes),
                        }),
                      complaints.fires > 0 &&
                        t('{count} reporting a fire', {
                          count: fmtNumber(complaints.fires),
                        }),
                      complaints.injuries > 0 &&
                        tp(complaints.injuries, '{count} injury', '{count} injuries', {
                          count: fmtNumber(complaints.injuries),
                        }),
                      complaints.deaths > 0 &&
                        tp(complaints.deaths, '{count} death', '{count} deaths', {
                          count: fmtNumber(complaints.deaths),
                        }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                <ComplaintKm
                  complaints={complaints}
                  recent={car.year >= new Date().getFullYear() - RECENT_YEARS}
                />
              </>
            )}
            <p className="text-xs text-zinc-500 mt-4 leading-relaxed">
              {t('Owners’ reports to')}{' '}
              <a href={NHTSA_LOOKUP} target="_blank" rel="noreferrer" className={linkClass}>
                NHTSA
              </a>{' '}
              {t('(U.S.): not confirmed defects, not adjusted for sales')}
              {dashboard.recordDates?.complaints &&
                t('; as of {date}', {
                  date: recallDate(dashboard.recordDates.complaints),
                })}
              .
            </p>
          </div>
        )}

        {investigations && (
          <Investigations
            investigations={investigations}
            name={name}
            asOf={dashboard.recordDates?.investigations}
            car={{ fuelType: car.engine.fuelType, mildHybrid: car.engine.mildHybrid }}
          />
        )}
      </div>
    </section>
  );
}
