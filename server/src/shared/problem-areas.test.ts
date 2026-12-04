import { describe, expect, it } from 'vitest';
import { problemAreaIn } from './problem-areas.js';

describe('problemAreaIn', () => {
  it('names the part a buyer asks about, in their words', () => {
    expect(problemAreaIn('rav4 transmission problems')?.area.slug).toBe('transmission');
    expect(problemAreaIn('cvt issues')?.area.slug).toBe('transmission');
    expect(problemAreaIn('honda civic air bag recalls')?.area.slug).toBe('air-bags');
    expect(problemAreaIn('suv brake issues')?.area.slug).toBe('brakes');
    expect(problemAreaIn('rav4 transmission problems')?.words).toBe('transmission');
  });

  it('reads the longer phrase first: emergency braking is driver assistance', () => {
    expect(problemAreaIn('automatic emergency braking problems')?.area.slug).toBe(
      'driver-assistance',
    );
    expect(problemAreaIn('seat belt complaints')?.area.slug).toBe('seats-belts');
  });

  it('finds nothing where no part is named', () => {
    expect(problemAreaIn('2017 cr-v problems')).toBeUndefined();
  });
});
