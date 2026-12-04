import { Link } from 'react-router-dom';
import type { ModelOverview } from '../types/car.types';
import { t, tp } from '../i18n';
import { fmtNumber } from '../i18n/format';

/**
 * What owners complained of most across a model's years, by problem area,
 * each to the model's years ranked by it: "Toyota RAV4 problems" answered
 * from the records. Not adjusted for sales; a model's years are what it is
 * compared with there.
 */
export default function ModelProblems({
  overview,
  className = '',
}: {
  overview: ModelOverview;
  className?: string;
}) {
  const problems = overview.problems ?? [];
  if (!problems.length) return null;
  const top = problems[0].complaints;
  const model = overview.path.replace(/^\/models\//, '');
  return (
    <section aria-labelledby="common-problems" className={className}>
      <h2 id="common-problems" className="block-title">
        {t('What owners complain of')}
      </h2>
      <ul className="mt-3 border-t border-zinc-800">
        {problems.map((problem) => (
          <li key={problem.slug} className="py-2.5 border-b border-zinc-800">
            <span className="flex items-baseline justify-between gap-3">
              <Link
                to={`/problems/${problem.slug}?model=${model}`}
                className="min-w-0 text-[15px] text-white hover:underline underline-offset-4 decoration-zinc-500"
              >
                {t(problem.label)}
              </Link>
              <span className="shrink-0 text-sm tabular-nums text-zinc-300">
                {fmtNumber(problem.complaints)}
              </span>
            </span>
            <span aria-hidden className="mt-1.5 block h-1.5 bg-zinc-900 overflow-hidden">
              <span
                className="block h-full bg-amber-300/70"
                style={{ width: `${Math.max(2, (problem.complaints / top) * 100)}%` }}
              />
            </span>
            <span className="mt-1 block text-xs text-zinc-500">
              {tp(problem.years, 'over {count} model year', 'over {count} model years', {
                count: problem.years,
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
        {t(
          'Owners’ complaints to NHTSA about each, over the model’s years on file. Each opens the years ranked by it.',
        )}
      </p>
    </section>
  );
}
