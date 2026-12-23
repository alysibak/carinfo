import { fmtDecimal } from '../i18n/format';

const KM_PER_MILE = 1.609344;

export function formatKwhPer100KmFromMi(kwhPer100Mi: number): string {
  if (kwhPer100Mi <= 0) return '';
  return `${fmtDecimal(kwhPer100Mi / KM_PER_MILE, 1)} kWh/100 km`;
}
