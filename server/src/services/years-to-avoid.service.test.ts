import { describe, expect, it } from 'vitest';
import { modelYearsToAvoid, yearsToAvoidIndex } from './years-to-avoid.service.js';
import { avoidPageOf } from '../shared/avoid-path.js';
import { getModelOverview } from './car.service.js';
import { yearVerdict } from '../shared/year-verdict.js';

describe('a model with years older than the verdict weighs', () => {
  // The Neon's 1995 had 976 complaints, seven typical years', and the page
  // said its complaints were spread evenly over its years.
  it('charts the years weighed, and says from which', () => {
    const neon = modelYearsToAvoid('dodge', 'neon')!;
    const since = new Date().getFullYear() - 24;
    expect(neon.since).toBe(since);
    expect(neon.years.length).toBeGreaterThan(0);
    expect(neon.years.every((row) => row.year >= since)).toBe(true);
  });
});

describe('years to avoid', () => {
  it('lists every model with a verdict, A to Z, each with its years to avoid and best years', () => {
    const { models } = yearsToAvoidIndex();
    expect(models.length).toBeGreaterThan(100);
    for (const [i, model] of models.entries()) {
      expect(model.page).toMatch(/^\/years-to-avoid\/[a-z0-9-]+\/[a-z0-9-]+$/);
      expect(model.avoid.length + model.best.length).toBeGreaterThan(0);
      expect(model.avoid.length).toBeLessThanOrEqual(3);
      if (i > 0) {
        const before = models[i - 1];
        expect(
          before.make.localeCompare(model.make) || before.name.localeCompare(model.name),
        ).toBeLessThanOrEqual(0);
      }
    }
  });

  it('says the same as the model page: the same years to avoid and best years', () => {
    const rav4 = yearsToAvoidIndex().models.find(
      (model) => model.page === '/years-to-avoid/toyota/rav4',
    )!;
    const overview = getModelOverview('toyota', 'rav4')!;
    const verdict = yearVerdict(overview.years, {
      generationStarts: overview.generations.map((generation) => generation.from),
    })!;
    expect(rav4.avoid.map((row) => row.year)).toEqual(verdict.avoid.map(({ row }) => row.year));
    expect(rav4.best).toEqual(verdict.best.map((row) => row.year));
  });

  it('lists the worst years on record once a model, against a real baseline, worst first', () => {
    const { worst } = yearsToAvoidIndex();
    expect(worst.length).toBeGreaterThan(5);
    expect(new Set(worst.map((row) => row.page)).size).toBe(worst.length);
    for (const [i, row] of worst.entries()) {
      expect(row.complaints).toBeGreaterThanOrEqual(150);
      if (i > 0) expect(row.times).toBeLessThanOrEqual(worst[i - 1].times);
    }
  });

  it('gives a model’s years to avoid with what owners complained of', () => {
    const model = modelYearsToAvoid('toyota', 'rav4')!;
    expect(model.make).toBe('Toyota');
    expect(model.page).toBe('/years-to-avoid/toyota/rav4');
    expect(model.modelPath).toBe('/models/toyota/rav4');
    expect(model.typical).toBeGreaterThan(0);
    expect(model.avoid.length).toBeGreaterThan(0);
    for (const row of model.avoid) {
      expect(row.complaints).toBeGreaterThanOrEqual(Math.max(20, model.typical * 2));
      expect(row.times).toBeCloseTo(row.complaints / model.typical, 1);
      expect(row.parts.length).toBeGreaterThan(0);
      expect(row.parts.length).toBeLessThanOrEqual(5);
      expect(row.path).toMatch(/^\/(models\/toyota\/rav4\/\d{4}|car\/)/);
    }
    // Every year on record for the chart, newest first, each year in one standing at most.
    const years = model.years.map((row) => row.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(
      model.years
        .filter((row) => row.standing === 'avoid')
        .map((row) => row.year)
        .sort(),
    ).toEqual(model.avoid.map((row) => row.year).sort());
  });

  it('names its page after the model’s', () => {
    expect(avoidPageOf('/models/honda/cr-v')).toBe('/years-to-avoid/honda/cr-v');
  });

  it('has nothing for a model not on file', () => {
    expect(modelYearsToAvoid('toyota', 'flux-capacitor')).toBeNull();
  });
});
