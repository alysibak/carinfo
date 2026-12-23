import { t } from '../i18n';

/** Currency used by the ownership / valuation model (every region is Canadian). */
export const DISPLAY_CURRENCY = 'CAD';

export function currencySectionNote(region: string): string {
  return t(
    'Estimates in CAD for {region}, from our cost model rather than quotes: your insurance, the car’s condition and local demand will move them.',
    { region },
  );
}

export function currencyMethodologyNote(region: string): string {
  return t(
    'Cost and value estimates are built for {region} drivers in CAD, using EPA fuel-economy ratings with {region} energy prices, insurance baselines, and a CAD-adjusted depreciation model.',
    { region },
  );
}
