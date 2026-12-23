import type { Wording } from '@carinfo/shared/wording';
import type { CarSpecs } from '../types/car.types';
import { msg } from '../i18n';
import { wording } from '../i18n/wording';

/*
 * Each label is in the reader's language unless another wording is passed:
 * the version chooser keeps English ones in the page's address.
 */

export function usesMpge(fuelType: string): boolean {
  return fuelType === 'electric' || fuelType === 'hydrogen';
}

const FUEL_LABELS: Record<string, string> = {
  hydrogen: msg('Hydrogen Fuel Cell'),
  'plug-in hybrid': msg('Plug-In Hybrid'),
  electric: msg('Electric'),
  gasoline: msg('Gasoline'),
  diesel: msg('Diesel'),
  hybrid: msg('Hybrid'),
  'natural gas': msg('Natural Gas (CNG)'),
};

export function formatFuelTypeLabel(fuelType: string, w: Wording = wording): string {
  const label = FUEL_LABELS[fuelType];
  return label ? w.t(label) : fuelType.charAt(0).toUpperCase() + fuelType.slice(1);
}

type FuelCar = { engine: Pick<CarSpecs['engine'], 'fuelType' | 'mildHybrid'> };

/**
 * The fuel, naming a mild hybrid: EPA files a 48 V mild hybrid (an S8, a Ram
 * eTorque) as a "Hybrid", but its motor never drives the car and it runs on
 * gasoline, so it is listed as gasoline and said to be a mild hybrid.
 */
export function formatCarFuelLabel(car: FuelCar, w: Wording = wording): string {
  const label = formatFuelTypeLabel(car.engine.fuelType, w);
  return car.engine.mildHybrid ? w.t('{label}, mild hybrid', { label }) : label;
}

/**
 * An engine's layout as people say it: "4-cylinder" for EPA's "I4", "V6" as
 * it is, "flat-4" for a boxer. A VR6 is a V6 to a shopper. The cylinder count
 * alone where the server knows no layout: EPA records only the count.
 */
export function engineLayoutLabel(
  configuration?: string,
  cylinders?: number,
  w: Wording = wording,
): string | null {
  if (configuration) {
    const inline = /^I(\d+)$/.exec(configuration);
    if (inline) return w.t('{n}-cylinder', { n: inline[1] });
    if (configuration === 'VR6') return 'V6';
    if (configuration === 'Rotary') return w.t('Rotary');
    const flat = /^Flat-(\d+)$/.exec(configuration);
    if (flat) return w.t('flat-{n}', { n: flat[1] });
    return configuration;
  }
  if (cylinders != null && cylinders > 0) return w.t('{n}-cylinder', { n: cylinders });
  return null;
}

const ASPIRATION_LABELS: Record<NonNullable<CarSpecs['engine']['aspiration']>, string> = {
  turbocharged: msg('Turbo'),
  supercharged: msg('Supercharged'),
  'turbocharged and supercharged': msg('Turbo + supercharged'),
};

/** "Turbo", "Supercharged"; null for a naturally aspirated or electric car. */
export function aspirationLabel(
  aspiration?: CarSpecs['engine']['aspiration'],
  w: Wording = wording,
): string | null {
  return aspiration ? w.t(ASPIRATION_LABELS[aspiration]) : null;
}

/** "2.0L", not "2L": engines are named to a tenth of a litre, or closer where the record is. */
export function engineLitres(displacement: number, w: Wording = wording): string {
  const decimals = Math.max(1, String(displacement).split('.')[1]?.length ?? 0);
  return w.t('{litres}L', { litres: w.number(displacement, decimals) });
}

export function formatEngineSystem(
  fuelType: string,
  displacement?: number | null,
  configuration?: string,
  cylinders?: number,
  aspiration?: CarSpecs['engine']['aspiration'],
  w: Wording = wording,
): string {
  if (fuelType === 'hydrogen') return w.t('Hydrogen Fuel Cell System');
  if (fuelType === 'electric') return w.t('Electric Motor');

  const parts: string[] = [];
  if (displacement != null && displacement > 0) parts.push(engineLitres(displacement, w));
  const layout = engineLayoutLabel(configuration, cylinders, w);
  if (layout) parts.push(layout);
  // "2.0L I4 Turbo": without it a Civic Type R read like the base 2.0L.
  const induction = aspirationLabel(aspiration, w);
  if (induction && parts.length) parts.push(induction);
  return parts.join(' ') || 'Not on file';
}
