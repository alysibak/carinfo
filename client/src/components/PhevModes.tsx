import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';
import { hasNumericValue } from '../utils/dataValue';
import { kWhPer100Km, litresPer100Km, rangeKm } from '../utils/efficiency';
import type { PhevModes as Modes } from '../utils/epaContent';

function Mode({ name, figures, note }: { name: string; figures: string[]; note: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-xs text-zinc-300">{name}</span>
        <span className="text-sm font-bold text-white">{figures.join(' · ')}</span>
      </div>
      <p className="text-xs text-zinc-400 leading-relaxed mt-1">{note}</p>
    </div>
  );
}

/**
 * A plug-in hybrid runs in two modes: both are shown rather than a confusing
 * blended figure, in the units of the rest of the site. They read "94 MPGe ·
 * 42 mi" and "38 MPG" beside kilometres everywhere else.
 */
export default function PhevModes({ modes }: { modes: Modes }) {
  const range = hasNumericValue(modes.electricRangeMi) ? rangeKm(modes.electricRangeMi!) : null;
  return (
    <div className="py-1 space-y-3">
      {hasNumericValue(modes.electricMpge) && (
        <Mode
          name={t('Electric mode')}
          figures={[
            `${kWhPer100Km(modes.electricMpge!)} kWh/100 km`,
            ...(range ? [`${range} km`] : []),
          ]}
          note={
            range
              ? t(
                  'Drives on battery power for about {km} km after a full charge, like an EV, then switches to gas automatically.',
                  { km: range },
                )
              : t(
                  'Drives on battery power after a full charge, like an EV, then switches to gas automatically.',
                )
          }
        />
      )}
      {hasNumericValue(modes.gasMpg) && (
        <Mode
          name={t('Gas mode')}
          figures={[t('{lpk} L/100 km', { lpk: litresPer100Km(modes.gasMpg!) })]}
          note={t(
            'Once the battery is used up it runs like a regular hybrid on gasoline. No plugging in required.',
          )}
        />
      )}
      {hasNumericValue(modes.chargeL2Hours) && (
        <p className="text-xs text-zinc-400 leading-relaxed">
          {t('Recharges in about {hours} h on a 240V Level 2 charger.', {
            hours: fmtNumber(modes.chargeL2Hours!),
          })}
        </p>
      )}
    </div>
  );
}
