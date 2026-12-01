import { Link } from 'react-router-dom';
import type { VehicleRecentRecall } from '../types/vehicle.types';
import { KIND_COPY, modelName, yearSpan } from '../utils/vehicleKinds';
import { complaintPart, recallDate, recallHeadline } from '../utils/recalls';
import { t } from '../i18n';

/**
 * The newest recalls on file, each a line: when, the part, the models it
 * takes in, and what is wrong; a tap opens the first model's year.
 */
export default function RecentRecalls({
  recalls,
  showKind = false,
  className = '',
}: {
  recalls: VehicleRecentRecall[];
  /** On the page of every kind, each line names its kind. */
  showKind?: boolean;
  className?: string;
}) {
  if (!recalls.length) return null;
  return (
    <section aria-labelledby="recent-recalls" className={className}>
      <h2 id="recent-recalls" className="eyebrow mb-3">
        {t('Recalled lately')}
      </h2>
      <ul className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 border-t border-zinc-900">
        {recalls.map((recall) => {
          const [lead] = recall.models;
          const headline = recallHeadline(recall.summary);
          return (
            <li key={recall.number} className="border-b border-zinc-900">
              <Link to={recall.path} className="group block py-3 min-h-[44px]">
                <span className="block text-xs text-zinc-500 tabular-nums">
                  {[
                    recallDate(recall.date),
                    showKind ? t(KIND_COPY[recall.kind].title) : null,
                    complaintPart(recall.system),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className="block text-[15px] text-white mt-0.5 group-hover:underline underline-offset-4">
                  {lead.make} {modelName(lead.name)}{' '}
                  <span className="text-zinc-400 tabular-nums">
                    {yearSpan(lead.first, lead.last)}
                  </span>
                  {recall.models.length + recall.more > 1 && (
                    <span className="text-zinc-500 text-[13px]">
                      {' '}
                      {t('+ {count} more', { count: recall.models.length - 1 + recall.more })}
                    </span>
                  )}
                </span>
                {headline && (
                  <span className="block text-[13px] text-zinc-400 mt-0.5 leading-snug line-clamp-2">
                    {headline}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
