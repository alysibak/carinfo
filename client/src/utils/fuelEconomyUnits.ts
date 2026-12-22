const KM_PER_MILE = 1.609344;

/** US EPA MPG → L/100 km. */
export function mpgToLPer100Km(mpg: number): number {
  if (mpg <= 0) return 0;
  return 235.215 / mpg;
}

/** US EPA MPGe → kWh/100 km. */
export function mpgeToKwhPer100Km(mpge: number): number {
  if (mpge <= 0) return 0;
  return 3370 / (mpge * KM_PER_MILE);
}

export function kwhPer100MiToKwhPer100Km(kwhPer100Mi: number): number {
  return kwhPer100Mi / KM_PER_MILE;
}

export function formatKwhPer100KmFromMi(kwhPer100Mi: number): string {
  if (kwhPer100Mi <= 0) return '';
  return `${kwhPer100MiToKwhPer100Km(kwhPer100Mi).toFixed(1)} kWh/100 km`;
}
