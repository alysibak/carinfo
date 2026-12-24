import { recallDate } from '../utils/recalls';
import { CANADA_RECALLS, inPageLanguage } from '../config/officialLinks';
import { t } from '../i18n';

const NHTSA = 'https://www.nhtsa.gov/recalls';

const linkClass =
  'text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500';

/** Where the other-vehicle pages' records come from, and how far they run. */
export default function VehicleSources({
  newest,
  complaints = true,
  className = '',
}: {
  /** The newest recall on file. */
  newest?: string;
  /** Whether the page shows NHTSA's owner complaints. */
  complaints?: boolean;
  className?: string;
}) {
  return (
    <p className={`text-xs text-zinc-500 leading-relaxed max-w-3xl ${className}`}>
      {t('Recalls:')}{' '}
      <a
        href={inPageLanguage(CANADA_RECALLS)}
        target="_blank"
        rel="noreferrer"
        className={linkClass}
      >
        {t('Transport Canada')}
      </a>
      {newest ? t(', the newest on file {date}', { date: recallDate(newest) }) : ''}
      {t('. Contains information licensed under the Open Government Licence – Canada.')}
      {complaints && (
        <>
          {' '}
          {t('Owner complaints:')}{' '}
          <a href={NHTSA} target="_blank" rel="noreferrer" className={linkClass}>
            {t('NHTSA')}
          </a>
          {t(', filed in the United States, where its names for a model match.')}
        </>
      )}
    </p>
  );
}
