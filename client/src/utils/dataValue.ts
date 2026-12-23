import { DISPLAY_CURRENCY } from './currency';
import {
  aspirationLabel,
  engineLayoutLabel,
  engineLitres,
  formatEngineSystem,
  usesMpge,
} from './fuelDisplay';
import type { Wording } from '@carinfo/shared/wording';
import type { CarSpecs } from '../types/car.types';
import { msg, t } from '../i18n';
import { fmtMoney } from '../i18n/format';
import { thousands } from './money';

/**
 * Single label for missing / invalid field values across the app: compared
 * against in English, and translated where it is shown.
 */
export const UNAVAILABLE_LABEL = msg('Not on file');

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
  const formatted = `${fmtMoney(value!)} ${DISPLAY_CURRENCY}`;
  return isEstimated ? t('{amount} (est.)', { amount: formatted }) : formatted;
}

const KM_PER_MILE = 1.609344;

export function formatCostPerKm(costPerMile: number | undefined | null): string {
  if (!hasNumericValue(costPerMile)) return UNAVAILABLE_LABEL;
  return `${fmtMoney(costPerMile! / KM_PER_MILE, 2)}/km ${DISPLAY_CURRENCY}`;
}

export function formatCurrency(value: number | undefined | null, isEstimated?: boolean): string {
  return formatCurrencyOrFallback(value, isEstimated);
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
    return engine.fuelType === 'hydrogen' ? 'FCEV' : t('Electric');
  }
  const parts: string[] = [];
  if (hasNumericValue(engine.displacement)) parts.push(engineLitres(engine.displacement!));
  const layout = engineLayoutLabel(engine.configuration, engine.cylinders);
  if (layout) parts.push(layout);
  const induction = aspirationLabel(engine.aspiration);
  if (induction && parts.length) parts.push(induction);
  return parts.join(' ') || UNAVAILABLE_LABEL;
}

/** Full engine descriptor for detail views. */
export function formatEngineForDetail(
  engine: {
    fuelType: string;
    displacement?: number | null;
    configuration?: string;
    cylinders?: number;
    aspiration?: CarSpecs['engine']['aspiration'];
  },
  w?: Wording,
): string {
  return formatEngineSystem(
    engine.fuelType,
    engine.displacement,
    engine.configuration,
    engine.cylinders,
    engine.aspiration,
    w,
  );
}

export function formatPriceShort(msrp?: number | null, isEstimated = false): string {
  if (!hasNumericValue(msrp)) return UNAVAILABLE_LABEL;
  const base = thousands(msrp!);
  return isEstimated ? `${base} ${DISPLAY_CURRENCY}` : base;
}
