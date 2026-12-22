import { DISPLAY_CURRENCY } from './currency';
import {
  aspirationLabel,
  engineLayoutLabel,
  engineLitres,
  formatEngineSystem,
  usesMpge,
} from './fuelDisplay';
import type { CarSpecs } from '../types/car.types';

/** Single label for missing / invalid field values across the app. */
export const UNAVAILABLE_LABEL = 'Not on file';

export interface FormatOptions {
  suffix?: string;
  /** When true, 0 renders as "0" (e.g. tailpipe CO₂ on EVs). Default false. */
  allowZero?: boolean;
}

export function hasNumericValue(value: unknown, options: FormatOptions = {}): boolean {
  if (typeof value !== 'number' || Number.isNaN(value)) return false;
  if (value === 0 && !options.allowZero) return false;
  return true;
}

export function hasTextValue(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isUnavailableFormatted(text: string): boolean {
  return text === UNAVAILABLE_LABEL;
}

export function formatOrFallback(
  value: number | string | null | undefined,
  options: FormatOptions = {},
): string {
  if (typeof value === 'string') {
    return hasTextValue(value) ? value.trim() : UNAVAILABLE_LABEL;
  }
  if (!hasNumericValue(value, options)) return UNAVAILABLE_LABEL;
  const n = value as number;
  if (Number.isInteger(n) || options.suffix) {
    return `${Math.round(n)}${options.suffix ?? ''}`;
  }
  return `${n}${options.suffix ?? ''}`;
}

export function formatCurrencyOrFallback(
  value: number | null | undefined,
  isEstimated = false,
): string {
  if (!hasNumericValue(value)) return UNAVAILABLE_LABEL;
  const formatted = `$${Math.round(value!).toLocaleString()}`;
  if (isEstimated) return `${formatted} ${DISPLAY_CURRENCY} (est.)`;
  return `${formatted} ${DISPLAY_CURRENCY}`;
}

const KM_PER_MILE = 1.609344;

export function formatCostPerKm(
  costPerMile: number | undefined | null,
  range?: { low?: number | null; high?: number | null },
): string {
  if (!hasNumericValue(costPerMile)) return UNAVAILABLE_LABEL;
  const perKm = costPerMile! / KM_PER_MILE;
  const mid = `$${perKm.toFixed(2)}/km ${DISPLAY_CURRENCY}`;
  if (range?.low != null && range?.high != null && range.low !== range.high) {
    const lowKm = range.low / KM_PER_MILE;
    const highKm = range.high / KM_PER_MILE;
    return `$${lowKm.toFixed(2)}-$${highKm.toFixed(2)}/km ${DISPLAY_CURRENCY}`;
  }
  return mid;
}

export function formatCurrency(value: number | undefined | null, isEstimated?: boolean): string {
  return formatCurrencyOrFallback(value, isEstimated);
}

export function formatEngineForCard(fuelType: string, displacement?: number | null): string {
  if (usesMpge(fuelType)) {
    return fuelType === 'hydrogen' ? 'FCEV' : 'EV';
  }
  return formatOrFallback(displacement, { suffix: 'L' });
}

/** Engine line with displacement + layout when EPA carries both. */
export function formatEngineDetailForCard(engine: {
  fuelType: string;
  displacement?: number | null;
  configuration?: string;
  cylinders?: number;
  aspiration?: CarSpecs['engine']['aspiration'];
}): string {
  if (usesMpge(engine.fuelType)) {
    return engine.fuelType === 'hydrogen' ? 'FCEV' : 'Electric';
  }
  const parts: string[] = [];
  if (hasNumericValue(engine.displacement)) parts.push(engineLitres(engine.displacement!));
  const layout = engineLayoutLabel(engine.configuration, engine.cylinders);
  if (layout) parts.push(layout);
  const induction = aspirationLabel(engine.aspiration);
  if (induction && parts.length) parts.push(induction);
  return parts.length ? parts.join(' ') : formatEngineForCard(engine.fuelType, engine.displacement);
}

/** Full engine descriptor for detail views. */
export function formatEngineForDetail(engine: {
  fuelType: string;
  displacement?: number | null;
  configuration?: string;
  cylinders?: number;
  aspiration?: CarSpecs['engine']['aspiration'];
}): string {
  return formatEngineSystem(
    engine.fuelType,
    engine.displacement,
    engine.configuration,
    engine.cylinders,
    engine.aspiration,
  );
}

export function formatPriceShort(msrp?: number | null, isEstimated = false): string {
  if (!hasNumericValue(msrp)) return UNAVAILABLE_LABEL;
  const base = `$${Math.round(msrp! / 1000)}k`;
  return isEstimated ? `${base} ${DISPLAY_CURRENCY}` : base;
}
