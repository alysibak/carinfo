import type { CarSpecs } from '../types/car.types';
import { t } from '../i18n';
import { fmtMoney } from '../i18n/format';
import { DISPLAY_CURRENCY } from './currency';
import { usesMpge } from './fuelDisplay';

export function efficiencyUnit(car: CarSpecs): 'MPG' | 'MPGe' {
  return usesMpge(car.engine.fuelType) ? 'MPGe' : 'MPG';
}

/**
 * An annual fuel/energy cost for display. Takes the figure the server computed
 * for the viewer's cost region (the dashboard's `ownership.annualCost.energy`)
 * rather than working one out here: this file used to carry its own copy of
 * the cost engine, fixed to the default region, so choosing B.C. changed the
 * cost section while the glance row and spec list kept Ontario prices.
 */
export function formatAnnualEnergyCost(annualCad: number | null | undefined): string | null {
  if (annualCad == null || !(annualCad > 0)) return null;
  return t('{amount} {currency}/yr (est.)', {
    amount: fmtMoney(annualCad),
    currency: DISPLAY_CURRENCY,
  });
}
