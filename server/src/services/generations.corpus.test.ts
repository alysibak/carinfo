import { describe, expect, it } from 'vitest';
import { getAllCars, getModelOverview } from './car.service.js';
import { GENERATIONS_THROUGH, generationOf } from '../utils/generations.js';

describe('the generation list against the cars on file', () => {
  it('has a current car for every generation it calls on sale', () => {
    // It called the Nissan GT-R "2009 on", though none came after 2024.
    const newest = new Map<string, number>();
    for (const car of getAllCars()) {
      const label = generationOf(car);
      if (!label?.endsWith(' on)')) continue;
      // The Grand Cherokee L had the new body a year before the rest: one generation, two years.
      const generation = `${car.make} ${label.replace(/ \(.*/, '')}`;
      newest.set(generation, Math.max(newest.get(generation) ?? 0, car.year));
    }
    expect(newest.size).toBeGreaterThan(30);
    const gone = [...newest].filter(([, year]) => year < GENERATIONS_THROUGH - 1);
    expect(gone).toEqual([]);
  });

  it('starts each generation in the year it came', () => {
    const starts = (make: string, model: string) =>
      Object.fromEntries(
        getModelOverview(make, model)!.generations.map(({ label, from }) => [
          label.split(' ')[0],
          from,
        ]),
      );
    // A changeover year had no generation, so the next one was the "New generation".
    expect(starts('bmw', '3-series')).toMatchObject({ E90: 2006, F30: 2012, G20: 2019, G50: 2027 });
    expect(starts('jeep', 'wrangler')).toMatchObject({ JK: 2007, JL: 2018 });
    expect(starts('ford', 'f-150')).toMatchObject({ PN96: 1997, P221: 2004 });
    const f150 = getModelOverview('ford', 'f-150')!.years;
    const said = (year: number) =>
      f150.find((row) => row.year === year)?.changes?.some(({ kind }) => kind === 'generation');
    expect(said(2004)).toBe(true);
    expect(said(2005)).toBeFalsy();
  });
});
