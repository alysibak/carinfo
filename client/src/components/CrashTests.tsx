import { Link } from 'react-router-dom';
import type { CarDashboard, CarSpecs, NhtsaRating, SaferAlternative } from '../types/car.types';
import { availabilityLabel, rolloverRiskText, testedLabel } from '../utils/safetyTech';
import { recallDate } from '../utils/recalls';
import { SpecLabel } from './SpecExplain';
import RatingStars from './RatingStars';
import { msg, t } from '../i18n';

const NHTSA_RATINGS = 'https://www.nhtsa.gov/ratings';

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500';

const SCORES = [
  ['overall', msg('Overall')],
  ['frontal', msg('Frontal')],
  ['side', msg('Side')],
  ['rollover', msg('Rollover')],
] as const;

const TECH = [
  ['esc', msg('Stability control'), 'stabilityControl'],
  ['fcw', msg('Forward collision warning'), 'collisionWarning'],
  ['ldw', msg('Lane departure warning'), 'laneDepartureWarning'],
] as const;

/** "Overall 4 · Frontal 3 · Side 5 · Rollover 4", or what NHTSA left unrated. */
function scoreLine(test: NhtsaRating): string {
  const scores = SCORES.filter(([key]) => test[key]).map(
    ([key, label]) => `${t(label)} ${test[key]}/5`,
  );
  return scores.length ? scores.join(' · ') : t('No star ratings');
}

/** Why a rival is named: "5/5 overall (this one 4/5)". */
function saferReason(rival: SaferAlternative, stars: number | undefined): string {
  return rival.warns
    ? t('{stars}/5 overall and forward collision warning standard', { stars: rival.stars })
    : t('{stars}/5 overall (this one {own}/5)', { stars: rival.stars, own: stars ?? '—' });
}

/**
 * NHTSA's 5-Star Safety Ratings for the car's model year, from the tests of
 * its body and drivetrain (the server's utils/nhtsa-ratings.ts), with the
 * safety technology NHTSA lists. Where several tests describe the car (a
 * pickup's cabs, a year rated twice), each is listed and the scores shown
 * are the lowest.
 */
export default function CrashTests({ dashboard, car }: { dashboard: CarDashboard; car: CarSpecs }) {
  const tests = dashboard.nhtsaTests ?? [];
  const rating = car.safetyRating;
  if (!tests.length && !rating?.overall) return null;
  const scores = SCORES.filter(([key]) => rating?.[key]);
  const tech = car.safetyTech;
  const several = tests.length > 1;

  return (
    <section id="safety" className="border-b border-zinc-900 scroll-mt-32">
      <div className="page-wrap-wide section-y-tight grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
        <div className="min-w-0">
          <h2 className="block-title mb-1">{t('Crash tests')}</h2>
          <p className="text-[13px] text-zinc-400 mb-3 leading-relaxed">
            {scores.length
              ? several
                ? t(
                    'NHTSA’s 5-Star Safety Ratings (U.S.). NHTSA tested {count} versions that match this car; each score shown is the lowest any of them got.',
                    { count: tests.length },
                  )
                : t('NHTSA’s 5-Star Safety Ratings (U.S.) for the version it tested.')
              : t('NHTSA lists this version but has not given it star ratings.')}
          </p>
          {scores.length > 0 && (
            <div
              className={`grid gap-px bg-zinc-800 ${scores.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : scores.length === 3 ? 'grid-cols-3' : scores.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}
            >
              {scores.map(([key, label]) => (
                <div key={key} className="bg-black px-2 sm:px-3 py-3.5 sm:py-4 text-center min-w-0">
                  <p className="text-xs text-zinc-500 mb-1">{t(label)}</p>
                  <p className="text-lg sm:text-xl font-bold tabular-nums">
                    {rating![key]}
                    <span className="text-xs text-zinc-500">/5</span>
                  </p>
                  <RatingStars
                    stars={rating![key] as number}
                    className="w-3 h-3 sm:w-3.5 sm:h-3.5"
                  />
                </div>
              ))}
            </div>
          )}
          {rating?.rolloverRisk != null && (
            <p className="text-sm text-zinc-300 mt-3 leading-relaxed">
              <SpecLabel
                label={t('Chance of rolling over in a single-vehicle crash:')}
                glossaryKey="rolloverRisk"
              />{' '}
              <span className="font-semibold text-white tabular-nums">
                {rolloverRiskText(rating.rolloverRisk)}
              </span>
              <span className="text-zinc-500">
                {several ? t(' (the highest of the versions tested)') : ''}
              </span>
            </p>
          )}
          {tests.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-zinc-500 mb-1.5">
                {several ? t('Versions NHTSA tested') : t('Version NHTSA tested')}
              </p>
              <ul className="space-y-1.5">
                {tests.map((test) => (
                  <li key={test.id} className="text-sm leading-snug">
                    <span className="text-zinc-300" title={`NHTSA: ${test.tested}`}>
                      {testedLabel(test.tested)}
                    </span>
                    {several && (
                      <span className="block text-xs text-zinc-500 tabular-nums">
                        {scoreLine(test)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {tech && (
          <div className="min-w-0">
            <h2 className="block-title mb-1">{t('Safety technology')}</h2>
            <p className="text-[13px] text-zinc-400 mb-3 leading-relaxed">
              {several
                ? t('NHTSA’s list for the versions it tested. “Not listed” does not mean missing.')
                : t('NHTSA’s list for the version it tested. “Not listed” does not mean missing.')}
            </p>
            <dl className="divide-y divide-zinc-900 border-y border-zinc-900">
              {TECH.map(([key, label, glossaryKey]) => (
                <div key={key} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                  <dt className="text-zinc-400 min-w-0">
                    <SpecLabel label={t(label)} glossaryKey={glossaryKey} />
                  </dt>
                  <dd
                    className={`text-right shrink-0 ${tech[key] ? 'text-white font-medium' : 'text-zinc-500'}`}
                  >
                    {availabilityLabel(tech[key])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {dashboard.saferAlternatives && dashboard.saferAlternatives.length > 0 && (
          <div className="md:col-span-2 min-w-0">
            <h3 className="text-sm font-semibold text-white mb-1">
              {t('Rated higher among cars shopped against it')}
            </h3>
            <ul className="space-y-1">
              {dashboard.saferAlternatives.map((alt) => (
                <li key={alt.id} className="text-sm">
                  <Link to={`/car/${encodeURIComponent(alt.id)}`} className={linkClass}>
                    {alt.label}
                  </Link>
                  <span className="text-zinc-500">
                    {t(': {reason}', { reason: saferReason(alt, car.safetyRating?.overall) })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="md:col-span-2 text-xs text-zinc-500 leading-relaxed">
          <a href={NHTSA_RATINGS} target="_blank" rel="noreferrer" className={linkClass}>
            {t('NHTSA 5-Star Safety Ratings')}
          </a>{' '}
          {t(
            '· Frontal ratings compare only cars of similar size and weight. Pre-2011 ratings (other tests) are not shown.',
          )}
          {dashboard.recordDates?.ratings &&
            t(' Ratings as of {date}.', {
              date: recallDate(dashboard.recordDates.ratings),
            })}
        </p>
      </div>
    </section>
  );
}
