import { Link } from 'react-router-dom';
import type { ModelOverview } from '../types/car.types';
import { investigationKind, investigationPart, investigationText } from '../utils/investigations';
import { recallDate } from '../utils/recalls';
import { t } from '../i18n';

/** [[2024, 2026]] → "2024–2026". */
const yearsText = (runs: Array<[number, number]>) =>
  runs.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');

/**
 * The possible defects NHTSA is looking into now in any of the model's
 * years, newest first, each with the years it covers: what a buyer of one
 * of those years should ask about. An investigation is not a finding.
 */
export default function ModelInvestigations({
  overview,
  className = '',
}: {
  overview: ModelOverview;
  className?: string;
}) {
  const open = overview.investigations ?? [];
  if (!open.length) return null;
  return (
    <section aria-labelledby="under-investigation" className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="under-investigation" className="block-title">
          {t('Under investigation now')}
        </h2>
        <span className="text-2xl font-bold tabular-nums leading-none text-amber-300">
          {open.length}
        </span>
      </div>
      <ul className="mt-3 border-t border-zinc-800">
        {open.map((record) => (
          <li
            key={record.id}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)] gap-x-3 sm:gap-x-5 py-3 border-b border-zinc-800"
          >
            <span className="pt-0.5 text-sm font-semibold tabular-nums text-amber-300">
              {yearsText(record.years)}
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-medium text-white">
                {investigationText(record.subject)}
              </span>
              <span className="block mt-0.5 text-[13px] text-zinc-400">
                {investigationPart(record.component)} · {investigationKind(record.kind)} {record.id}{' '}
                · {t('opened {date}', { date: recallDate(record.opened) })}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
        {t(
          'Possible defects NHTSA, the U.S. safety regulator, is looking into; an investigation is not a finding, and many end in a recall in Canada too.',
        )}{' '}
        <Link
          to="/investigations"
          className="text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700"
        >
          {t('Every open investigation')}
        </Link>
      </p>
    </section>
  );
}
