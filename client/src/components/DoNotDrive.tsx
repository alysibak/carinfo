import type { RecallVerdict } from '../utils/recallVerdict';
import { t, tp } from '../i18n';
import { fmtDate, fmtNumber } from '../i18n/format';

/**
 * First on a VIN's result where a recall on its model year tells owners not
 * to drive the car, or to park it outside, until it is repaired. Whether this
 * car's repair was done is in the maker's records alone, so it says what to
 * ask, and quotes the notice.
 */
export default function DoNotDrive({
  verdict,
  name,
}: {
  verdict: Extract<RecallVerdict, { tone: 'stop' | 'park' }>;
  name: string;
}) {
  const { recall, warning } = verdict.lead;
  return (
    <div className="mb-6 border-l-4 border-red-500/70 bg-red-950/30 px-5 py-5">
      <h3 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-red-300">
        {verdict.tone === 'stop'
          ? t('A recall says not to drive it')
          : t('A recall says to park it outside')}
      </h3>
      <p className="mt-2 text-[15px] text-zinc-200 leading-relaxed max-w-2xl">
        {verdict.tone === 'stop'
          ? t(
              'A recall on the {name} tells owners not to drive it until it is repaired. Ask the seller or the rental counter whether this car’s repair was done.',
              { name },
            )
          : t(
              'A recall on the {name} tells owners to park it outside, away from buildings, until it is repaired: a fire risk. Ask the seller or the rental counter whether this car’s repair was done.',
              { name },
            )}
      </p>
      {warning && (
        <figure className="mt-4 border-l border-red-500/40 pl-4 max-w-2xl">
          <blockquote className="text-sm text-white leading-relaxed">
            <q>{warning.sentence}</q>
          </blockquote>
          <figcaption className="mt-1 text-xs tabular-nums text-zinc-400">
            {t('Recall {number}', { number: recall.number })} · {fmtDate(recall.date)}
            {recall.units != null &&
              ` · ${tp(recall.units, '{count} vehicle in Canada', '{count} vehicles in Canada', {
                count: fmtNumber(recall.units),
              })}`}
          </figcaption>
        </figure>
      )}
    </div>
  );
}
