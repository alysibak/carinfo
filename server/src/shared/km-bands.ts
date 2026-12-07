/**
 * Owners' complaints by the distance on the clock when the fault came, from
 * the mileage NHTSA's complaint records give: counted in these bands of
 * kilometres, by their upper ends; the last band, 250,000 km and up, is open.
 * Only complaints that give a distance are counted.
 */
export const KM_BANDS = [25_000, 50_000, 75_000, 100_000, 150_000, 200_000, 250_000] as const;

/** How many bands there are: one past the last upper end. */
export const KM_BAND_COUNT = KM_BANDS.length + 1;

/** Fewer complaints that give a distance than this tell too little to show. */
export const MIN_KM_COUNTED = 10;

const KM_PER_MILE = 1.609344;

/** A complaint's distance in km from NHTSA's miles; none where it gives none (0) or a typo. */
export function kmFromMiles(miles: string | number | undefined): number | null {
  const value = Number(miles);
  return Number.isFinite(value) && value > 0 && value < 1_000_000 ? value * KM_PER_MILE : null;
}

/** The band a distance falls in: 0 for under 25,000 km, the last for 250,000 km and up. */
export function kmBand(km: number): number {
  const band = KM_BANDS.findIndex((top) => km < top);
  return band < 0 ? KM_BANDS.length : band;
}

/** A band's lower and upper ends; the open last band is taken as 50,000 km wide. */
export function bandRange(band: number): [number, number] {
  const low = band === 0 ? 0 : KM_BANDS[band - 1];
  const high = KM_BANDS[band] ?? low + 50_000;
  return [low, high];
}

/** Whether enough complaints give a distance for their spread to say something. */
export function kmCounted(bands: number[] | undefined): bands is number[] {
  return !!bands && bands.reduce((sum, count) => sum + count, 0) >= MIN_KM_COUNTED;
}

/** Adds one set of band counts to another, as many as either has. */
export function addBands(into: number[] | undefined, from: number[]): number[] {
  const sum = into ? [...into] : new Array<number>(KM_BAND_COUNT).fill(0);
  from.forEach((count, band) => (sum[band] = (sum[band] ?? 0) + count));
  return sum;
}

/**
 * The distance by which half the complaints had come, read off the bands as
 * if they were spread evenly within each, to the nearest 5,000 km; none for
 * no complaints.
 */
export function medianKm(counts: number[]): number | undefined {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (!total) return undefined;
  const half = total / 2;
  let before = 0;
  for (let band = 0; band < counts.length; band++) {
    const count = counts[band];
    if (before + count >= half && count > 0) {
      const [low, high] = bandRange(band);
      const km = low + ((half - before) / count) * (high - low);
      return Math.round(km / 5_000) * 5_000;
    }
    before += count;
  }
  return undefined;
}
