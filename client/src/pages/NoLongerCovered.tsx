import { Link } from 'react-router-dom';
import { useNoIndex, usePageMeta } from '../utils/pageMeta';
import { CANADA_RECALLS } from '../utils/vehicleKinds';
import { locale, t } from '../i18n';

/**
 * A kind the site covered once (motorcycles, RVs, trailers and the rest): the
 * server answers its pages as gone, and this says where their recalls are.
 */
export default function NoLongerCovered() {
  const message = t(
    'CarInfo covers cars, heavy-duty pickups and vans, child car seats and tires. The Government of Canada’s recall search covers motorcycles, RVs, trailers and every other kind of vehicle.',
  );
  usePageMeta(t('No longer covered'), message);
  useNoIndex();
  const link =
    'text-zinc-200 underline underline-offset-4 decoration-zinc-600 hover:text-white min-h-[44px] inline-flex items-center';
  return (
    <div className="min-h-[60vh] bg-black text-white flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full">
        <h1 className="page-title mb-3">{t('No longer covered')}</h1>
        <p className="text-sm text-zinc-400 leading-relaxed">{message}</p>
        <ul className="mt-8 flex flex-col sm:flex-row sm:flex-wrap gap-x-6 text-sm">
          <li>
            <a
              href={locale() === 'fr' ? CANADA_RECALLS.fr : CANADA_RECALLS.en}
              target="_blank"
              rel="noreferrer"
              className={link}
            >
              {t('Search recalls in Canada')} ↗
            </a>
          </li>
          <li>
            <Link to="/vehicles" className={link}>
              {t('Recall check')}
            </Link>
          </li>
          <li>
            <Link to="/search" className={link}>
              {t('Search cars')}
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}
