import type { CarSpecs } from '../types/car.types';
import { msg, t } from '../i18n';
import { fmtDecimal } from '../i18n/format';

const KM_PER_MILE = 1.609344;
/** Miles in 100 km: hydrogen's "MPGe" is miles per kilogram. */
const MILES_PER_100KM = 100 / KM_PER_MILE;
/** L/100 km at one mile per US gallon; the two are inverses. */
export const LITRES_AT_1_MPG = 235.215;
/** The same for an electric car's MPGe: EPA counts 33.7 kWh as a gallon. */
const KWH_AT_1_MPGE = 3370 / KM_PER_MILE;

export type EfficiencyUnit = 'L/100 km' | 'kWh/100 km' | 'kg/100 km';

export interface Efficiency {
  /** In `unit`; lower is better for every unit. */
  value: number;
  unit: EfficiencyUnit;
  /** The figure alone, as the reader writes it: "7.6", or "7,6" in French. */
  figure: string;
  /** "7.6 L/100 km". */
  text: string;
  /** The EPA figure it comes from, for readers who think in it: "31 US mpg". */
  epa: string;
  /** What the figure is, translated where it is shown: "Fuel use", "Gas-mode fuel use". */
  label: string;
}

/** EPA's miles per gallon as litres per 100 km: "7.6", or "7,6" in French. */
export function litresPer100Km(mpg: number): string {
  return fmtDecimal(LITRES_AT_1_MPG / mpg, 1);
}

/** An electric car's MPGe as kWh per 100 km: "22.3". */
export function kWhPer100Km(mpge: number): string {
  return fmtDecimal(KWH_AT_1_MPGE / mpge, 1);
}

/** A figure in a unit, to the decimals the unit is read to. */
export function efficiencyFigure(value: number, unit: string): string {
  return fmtDecimal(value, unit === 'kg/100 km' ? 2 : 1);
}

type Basis = 'combined' | 'city' | 'highway';

/**
 * A car's efficiency the way Canadian shoppers read it: litres per 100 km for
 * anything burning fuel, kWh per 100 km for EVs, kg per 100 km for hydrogen.
 * The EPA's miles-per-gallon figure rides along as the secondary line; it used
 * to be the headline everywhere, with L/100 km in small print.
 */
export function efficiencyOf(
  car: Pick<CarSpecs, 'engine' | 'fuelEconomy' | 'epa'>,
  basis: Basis = 'combined',
): Efficiency | null {
  const rating = car.fuelEconomy[basis];
  const fuel = car.engine.fuelType;

  if (fuel === 'electric') {
    // EPA's measured consumption beats a conversion from MPGe when it is on file.
    const kWhPerMi = basis === 'combined' ? car.epa?.kWhPer100Mi : undefined;
    const value =
      kWhPerMi && kWhPerMi > 0
        ? kWhPerMi / KM_PER_MILE
        : rating && rating > 0
          ? KWH_AT_1_MPGE / rating
          : null;
    if (value == null) return null;
    return {
      ...inUnit(round1(value), 'kWh/100 km'),
      epa: rating && rating > 0 ? t('{mpge} MPGe', { mpge: Math.round(rating) }) : '',
      label: msg('Energy use'),
    };
  }

  if (!rating || rating <= 0) return null;

  if (fuel === 'hydrogen') {
    return {
      ...inUnit(Math.round((MILES_PER_100KM / rating) * 100) / 100, 'kg/100 km'),
      epa: t('{mpge} MPGe', { mpge: Math.round(rating) }),
      label: msg('Hydrogen use'),
    };
  }

  return {
    ...inUnit(round1(LITRES_AT_1_MPG / rating), 'L/100 km'),
    // EPA rates per US gallon: an imperial-gallon mpg is a fifth higher.
    epa: t('{mpg} US mpg', { mpg: Math.round(rating) }),
    // A plug-in hybrid's combined rating is its gas-mode figure.
    label: fuel === 'plug-in hybrid' ? msg('Gas-mode fuel use') : msg('Fuel use'),
  };
}

function inUnit(value: number, unit: EfficiencyUnit) {
  const figure = efficiencyFigure(value, unit);
  return { value, unit, figure, text: `${figure} ${unit}` };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** EPA range in kilometres, from the miles EPA publishes. */
export function rangeKm(miles: number): number {
  return Math.round(miles * KM_PER_MILE);
}

/** EPA's tailpipe CO₂, published in grams per mile, as "210 g/km (338 g/mi)". */
export function formatCo2(gramsPerMile: number): string {
  if (gramsPerMile === 0) return '0 g/km';
  return `${Math.round(gramsPerMile / KM_PER_MILE)} g/km (${Math.round(gramsPerMile)} g/mi)`;
}
