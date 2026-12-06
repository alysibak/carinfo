import { describe, expect, it } from 'vitest';
import {
  BODIES,
  BUDGETS,
  bestUsed,
  bestUsedIndex,
  bestUsedSlug,
  parseBestUsedSlug,
} from './best-used.service.js';
import { modelVerdicts } from './years-to-avoid.service.js';

describe('best used cars by budget', () => {
  it('reads a list from its address, and nothing else', () => {
    expect(parseBestUsedSlug('suvs-under-15000')).toEqual({ body: 'suvs', budget: 15000 });
    expect(parseBestUsedSlug('cars-under-5000')).toEqual({ body: 'cars', budget: 5000 });
    expect(parseBestUsedSlug('suvs-under-12345')).toBeUndefined();
    expect(parseBestUsedSlug('boats-under-15000')).toBeUndefined();
    expect(parseBestUsedSlug('suvs')).toBeUndefined();
    expect(bestUsedSlug('pickups', 25000)).toBe('pickups-under-25000');
  });

  it('lists only better years that fit the budget, never a year to avoid', () => {
    const list = bestUsed('suvs', 15000)!;
    expect(list.models.length).toBeGreaterThan(10);
    expect(list.total).toBeGreaterThanOrEqual(list.models.length);
    const verdicts = new Map(modelVerdicts().map((entry) => [entry.modelPath, entry.verdict!]));
    for (const model of list.models) {
      const verdict = verdicts.get(model.modelPath)!;
      const avoid = new Set(verdict.avoid.map(({ row }) => row.year));
      const best = new Set(verdict.best.map((row) => row.year));
      expect(model.avoidPage).toBe(model.modelPath.replace('/models/', '/years-to-avoid/'));
      for (const year of model.years) {
        expect(year.from).toBeLessThan(15000);
        expect(avoid.has(year.year)).toBe(false);
        if (year.standing === 'best') expect(best.has(year.year)).toBe(true);
        else expect(year.complaints).toBeLessThanOrEqual(verdict.typical);
      }
      // Newest first within a model.
      const years = model.years.map((year) => year.year);
      expect(years).toEqual([...years].sort((a, b) => b - a));
      expect(model.lead.year).toBe(years[0]);
      expect(model.lead.bodyStyle).toBe('suv');
    }
    // Models by their newest year that fits, newest first.
    const leads = list.models.map((model) => model.lead.year);
    expect(leads).toEqual([...leads].sort((a, b) => b - a));
  });

  it('holds more models as the budget grows', () => {
    const counts = BUDGETS.map((budget) => bestUsed('cars', budget)!.total);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });

  it('counts every list, every body at every budget', () => {
    const index = bestUsedIndex();
    expect(index.bodies).toEqual(Object.keys(BODIES));
    expect(index.budgets).toEqual(BUDGETS);
    expect(Object.keys(index.counts)).toHaveLength(index.bodies.length * index.budgets.length);
    expect(index.counts['suvs-under-15000']).toBe(bestUsed('suvs', 15000)!.total);
  });

  it('has no list for a body or budget not offered', () => {
    expect(bestUsed('boats', 15000)).toBeUndefined();
    expect(bestUsed('suvs', 12345)).toBeUndefined();
  });
});
