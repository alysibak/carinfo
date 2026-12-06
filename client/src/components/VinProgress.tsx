import { vinCheckDigitValid } from '../utils/vin';
import { t } from '../i18n';

/**
 * How far along the VIN typed is, under the field: how many of its 17, then
 * whether its check digit (the 9th character) matches the rest, so a slip of
 * a key shows before it is looked up.
 */
export default function VinProgress({ vin, swapped }: { vin: string; swapped: boolean }) {
  const whole = vin.length === 17;
  const checks = whole && vinCheckDigitValid(vin);
  return (
    <div
      id="vin-progress"
      className="mt-2 max-w-2xl min-h-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs"
    >
      {vin.length > 0 && (
        <p
          className={`font-semibold tabular-nums ${
            !whole ? 'text-zinc-400' : checks ? 'text-accent' : 'text-amber-200'
          }`}
        >
          {!whole
            ? t('{n} of 17', { n: vin.length })
            : checks
              ? t('17 of 17, and its check digit matches')
              : t('17 of 17, but its check digit does not match: look for a mistyped character')}
        </p>
      )}
      {whole && !checks && (
        <p className="text-zinc-400">
          {t('Some VINs from outside North America carry no check digit.')}
        </p>
      )}
      {swapped && (
        <p className="text-zinc-400">{t('I, O and Q are never in a VIN: read as 1 and 0.')}</p>
      )}
    </div>
  );
}

/** What one VIN tells a buyer, in the order the page gives it. */
