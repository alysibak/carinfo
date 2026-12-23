import { useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import type { DerivedComparisonMetric, OwnershipAssumptions } from '../types/car.types';
import { formatCostPerKm } from '../utils/dataValue';
import { currencyMethodologyNote } from '../utils/currency';
import { useCostAssumptions } from '../utils/costAssumptions';
import { regionName } from '../stores/regionStore';
import { t } from '../i18n';
import { cityName } from '../utils/places';
import { fmtDecimal, fmtMonth, fmtNumber } from '../i18n/format';

interface Methodology {
  assumptions?: OwnershipAssumptions;
  derivedComparison?: DerivedComparisonMetric | null;
  warnings?: string[];
  practicalityNote?: string;
}

/** A link that opens what the page's cost and value estimates rest on. */
export default function ValuationLinks(props: Methodology) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center min-h-6 self-start text-xs text-zinc-300 underline underline-offset-2 hover:text-white transition-colors"
      >
        {t('How these estimates work')}
      </button>
      {open && <MethodologyModal {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function MethodologyModal({ onClose, ...methodology }: Methodology & { onClose: () => void }) {
  const containerRef = useModalFocus(true, onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
      onClick={onClose}
    >
      <div
        ref={containerRef}
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-zinc-950 border border-zinc-800 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 id="methodology-title" className="text-sm font-bold text-white">
            {t('How these estimates work')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white text-lg leading-none"
            aria-label={t('Close')}
          >
            ×
          </button>
        </div>
        <MethodologyBody {...methodology} />
      </div>
    </div>
  );
}

function MethodologyBody({
  assumptions,
  derivedComparison,
  warnings = [],
  practicalityNote,
}: Methodology) {
  // The prices and distance the figures were worked out from, on this region
  // and the visitor's own kilometres.
  const regional = useCostAssumptions();
  const { place, from, through, latest } = regional.pumpPrices;
  return (
    <div className="text-xs text-zinc-400 leading-relaxed space-y-4">
      <p>
        {currencyMethodologyNote(regionName(regional.id))}{' '}
        {t(
          'Individual condition, mileage, and local demand still move real prices. Check marketplaces when you are ready to buy or sell.',
        )}
      </p>
      {practicalityNote && (
        <p className="text-zinc-400 border-l-2 border-zinc-800 pl-3">{t(practicalityNote)}</p>
      )}
      {assumptions && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-400">{t('Assumptions')}</p>
          <ul className="space-y-1 list-none">
            <li>{t('Distance: {km} km a year', { km: fmtNumber(regional.annualKm) })}</li>
            <li>
              {t(
                'Fuel: ${regular}/L regular and ${diesel}/L diesel, {city}’s average from {from} to {through} (Statistics Canada). Premium adds ${premium}/L.',
                {
                  regular: fmtDecimal(regional.gasPriceCadPerL, 2),
                  diesel: fmtDecimal(regional.dieselPriceCadPerL, 2),
                  premium: fmtDecimal(regional.premiumOverRegularCadPerL, 2),
                  city: cityName(place),
                  from: fmtMonth(from),
                  through: fmtMonth(through),
                },
              )}{' '}
              {latest.regular != null &&
                t('In {month} alone, regular was ${price}/L.', {
                  month: fmtMonth(through),
                  price: fmtDecimal(latest.regular, 2),
                })}
            </li>
            <li>
              {t('Home charging: ${rate}/kWh', {
                rate: fmtDecimal(regional.electricityRateCadPerKwh, 3),
              })}
            </li>
            <li>{t('Insurance: costed as {tier}', { tier: t(assumptions.insuranceTier) })}</li>
            <li>
              {t('Loss of value: {curve}. New prices are US stickers × {ratio}.', {
                curve: t(assumptions.depreciationCurve),
                ratio: fmtDecimal(regional.vehiclePriceCadPerUsd, 2),
              })}
            </li>
          </ul>
        </div>
      )}
      {derivedComparison && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-400">{t('Derived comparison only')}</p>
          <p className="text-zinc-400">{t(derivedComparison.disclaimer)}</p>
          {derivedComparison.fuelCostPerMile != null && (
            <p>
              {t('Fuel / energy per km: {value}', {
                value: formatCostPerKm(derivedComparison.fuelCostPerMile),
              })}
            </p>
          )}
          {derivedComparison.effectiveCostPerMile != null && (
            <p>
              {t('Effective cost per km: {value}', {
                value: formatCostPerKm(derivedComparison.effectiveCostPerMile),
              })}
            </p>
          )}
        </div>
      )}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((warning) => (
            <p key={warning} className="text-amber-200/80 border-l-2 border-amber-800 pl-3">
              {t(warning)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
