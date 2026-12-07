import { describe, expect, it } from 'vitest';
import {
  addBands,
  bandRange,
  kmBand,
  kmCounted,
  kmFromMiles,
  KM_BAND_COUNT,
  medianKm,
} from './km-bands.js';

describe('complaints by the distance on the clock', () => {
  it('takes NHTSA’s miles as kilometres, and none for a 0 or a typo', () => {
    expect(kmFromMiles('62137')).toBeCloseTo(100_000, -1);
    expect(kmFromMiles('0')).toBeNull();
    expect(kmFromMiles('')).toBeNull();
    expect(kmFromMiles('9999999')).toBeNull();
  });

  it('puts a distance in its band, the last open', () => {
    expect(kmBand(0)).toBe(0);
    expect(kmBand(24_999)).toBe(0);
    expect(kmBand(25_000)).toBe(1);
    expect(kmBand(120_000)).toBe(4);
    expect(kmBand(400_000)).toBe(KM_BAND_COUNT - 1);
    expect(bandRange(4)).toEqual([100_000, 150_000]);
    expect(bandRange(KM_BAND_COUNT - 1)).toEqual([250_000, 300_000]);
  });

  it('adds counts band by band', () => {
    expect(addBands(undefined, [1, 2])).toEqual([1, 2, 0, 0, 0, 0, 0, 0]);
    expect(addBands([1, 2, 0, 0, 0, 0, 0, 0], [0, 1, 4])).toEqual([1, 3, 4, 0, 0, 0, 0, 0]);
  });

  it('keeps a spread only where ten or more complaints give a distance', () => {
    expect(kmCounted([2, 3, 4, 0, 0, 0, 0, 0])).toBe(false);
    expect(kmCounted([2, 3, 5, 0, 0, 0, 0, 0])).toBe(true);
    expect(kmCounted(undefined)).toBe(false);
  });

  it('reads the distance by which half had come, within its band', () => {
    // Ten in each of the first two bands: half by 25,000 km.
    expect(medianKm([10, 10, 0, 0, 0, 0, 0, 0])).toBe(25_000);
    // All in 100,000–150,000: the middle of it.
    expect(medianKm([0, 0, 0, 0, 8, 0, 0, 0])).toBe(125_000);
    expect(medianKm([0, 0, 0, 0, 0, 0, 0, 0])).toBeUndefined();
  });
});
