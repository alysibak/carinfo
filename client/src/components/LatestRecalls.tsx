import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../services/recordsApi';
import type { RecallFeedItem } from '@carinfo/types/records.types';
import CoveredModels from './CoveredModels';
import { complaintPart, recallHeadline } from '../utils/recalls';
import { t } from '../i18n';
import { fmtDate } from '../i18n/format';

const SHOWN = 5;

/**
 * The newest recalls in Canada, a line each: when, what, the models and
 * their pages. On the front page, so it changes as recalls come in; the
 * recalls page has the rest.
 */
export default function LatestRecalls() {
  const [recalls, setRecalls] = useState<RecallFeedItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .getLatestRecalls(SHOWN, { signal: controller.signal })
      .then(setRecalls)
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== 'AbortError') setFailed(true);
      });
    return () => controller.abort();
  }, []);

  if (failed || recalls?.length === 0) return null;

  return (
    <section aria-labelledby="latest-recalls">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-4">
        <h2 id="latest-recalls" className="section-title">
          {t('Latest recalls in Canada')}
        </h2>
        <Link
          to="/recalls"
          className="min-h-[44px] inline-flex items-center text-sm text-zinc-300 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-500"
        >
          {t('All recalls')}
        </Link>
      </div>
      <ol className="border-t border-zinc-800">
        {recalls
          ? recalls.map((recall) => {
              const headline = recallHeadline(recall.summary, 110);
              return (
                <li
                  key={recall.number}
                  className="grid grid-cols-[3.5rem_minmax(0,1fr)] sm:grid-cols-[5rem_minmax(0,1fr)] gap-x-3 sm:gap-x-5 py-3.5 border-b border-zinc-800"
                >
                  <time
                    dateTime={recall.date}
                    className="pt-0.5 text-sm tabular-nums text-zinc-400"
                  >
                    {fmtDate(recall.date, { month: 'short', day: 'numeric' })}
                  </time>
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-white">
                      {complaintPart(recall.system)}
                    </h3>
                    {headline && (
                      <p className="mt-0.5 text-sm text-zinc-400 leading-snug">{headline}</p>
                    )}
                    <CoveredModels models={recall.models} more={recall.moreModels} />
                  </div>
                </li>
              );
            })
          : Array.from({ length: SHOWN }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="h-24 border-b border-zinc-900 animate-pulse motion-reduce:animate-none"
              />
            ))}
      </ol>
    </section>
  );
}
