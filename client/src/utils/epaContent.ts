import type { CarSpecs } from '../types/car.types';
import { t } from '../i18n';
import { fmtNumber } from '../i18n/format';

/**
 * Helpers that turn raw EPA enrichment fields into dual-framed content:
 * a plain-language line for novices + the underlying technical figure for enthusiasts.
 * All values stay EPA-sourced (keep the EPA trust badge alongside them).
 */

export interface FuelSavings {
  /** EPA's figure as published: US dollars at US fuel prices, without its sign. */
  usd: number;
  /** True when the vehicle costs LESS to fuel than the average new vehicle. */
  saves: boolean;
}

/**
 * EPA's 5-year "you save / spend" vs. the average new vehicle, as EPA publishes
 * it on fueleconomy.gov: in US dollars, at US fuel prices. It was converted at
 * an exchange rate and shown as CAD, a figure no one could check and no
 * Canadian pump price behind it.
 */
export function fiveYearFuelSavings(car: CarSpecs): FuelSavings | null {
  // EPA's figure assumes US hydrogen pricing; the page already states H₂ fuel
  // cost can't be modelled for Ontario, so suppress it here to stay consistent.
  if (car.engine?.fuelType === 'hydrogen') return null;
  const usd = car.epa?.fuelSavings5yrUsd;
  if (usd == null || usd === 0) return null;
  return { usd: Math.abs(usd), saves: usd > 0 };
}

/** Compact glance value, e.g. "US$5,500 less". */
export function fuelSavingsShort(s: FuelSavings): string {
  const amount = fmtNumber(s.usd);
  return s.saves ? t('US${amount} less', { amount }) : t('US${amount} more', { amount });
}

export interface PhevModes {
  gasMpg?: number;
  electricMpge?: number;
  electricRangeMi?: number;
  chargeL2Hours?: number;
  blendedMpge?: number;
}

/** PHEV dual-mode economy, present only for plug-in hybrids with EPA mode data. */
export function phevModes(car: CarSpecs): PhevModes | null {
  const p = car.epa?.phev;
  if (!p) return null;
  if (p.gasMpg == null && p.electricMpge == null && p.electricRangeMi == null) return null;
  return {
    gasMpg: p.gasMpg,
    electricMpge: p.electricMpge,
    electricRangeMi: p.electricRangeMi,
    chargeL2Hours: p.chargeL2Hours,
    blendedMpge: p.blendedMpge,
  };
}
