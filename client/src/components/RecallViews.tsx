import ViewTabs from './ViewTabs';
import { t } from '../i18n';

/**
 * The records of defects, one page in three views: Transport Canada's recalls
 * by month, a year of them ranked, and what NHTSA is investigating.
 */
export default function RecallViews({ open }: { open: 'month' | 'year' | 'investigations' }) {
  return (
    <ViewTabs
      label={t('Recalls')}
      className="-mt-4 mb-6"
      tabs={[
        { to: '/recalls', label: t('By month'), on: open === 'month' },
        { to: '/recall-report', label: t('By year'), on: open === 'year' },
        { to: '/investigations', label: t('Under investigation'), on: open === 'investigations' },
      ]}
    />
  );
}
