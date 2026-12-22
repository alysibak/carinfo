import { Link } from 'react-router-dom';
import type { CarDashboard } from '../types/car.types';
import { buildProvenanceEntries, isVerifiedSource } from '../utils/dataTrust';
import { t } from '../i18n';

/**
 * Where the page's figures come from, in a line: how many are from public
 * records (EPA, NHTSA, NRCan, the maker's own) and how many are estimates,
 * and where the estimates are explained.
 */
export default function DataTrustPanel({ dashboard }: { dashboard: CarDashboard }) {
  const entries = buildProvenanceEntries(dashboard);
  if (entries.length === 0) return null;

  const verified = entries.filter((e) => isVerifiedSource(e.source)).length;
  const estimated = entries.filter((e) => e.source === 'estimated').length;

  return (
    <p className="page-wrap-wide py-4 border-t border-zinc-900 text-xs text-zinc-500 leading-relaxed">
      {estimated
        ? t(
            'Of the figures on this page, {verified} are from public records and {estimated} are estimates.',
            { verified, estimated },
          )
        : t('All {verified} figures on this page are from public records.', { verified })}{' '}
      <Link
        to="/methodology"
        className="text-zinc-400 underline underline-offset-4 decoration-zinc-700 hover:text-white"
      >
        {t('How we estimate value and running costs')}
      </Link>
    </p>
  );
}
