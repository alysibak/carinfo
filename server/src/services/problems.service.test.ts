import { describe, expect, it } from 'vitest';
import { problemAreas, problemRanking } from './problems.service.js';
import { PROBLEM_AREAS } from '../shared/problem-areas.js';

describe('problems', () => {
  it('counts every problem area across the model years on file', () => {
    const areas = problemAreas();
    expect(areas.map((a) => a.slug)).toEqual(PROBLEM_AREAS.map((a) => a.slug));
    expect(areas.find((a) => a.slug === 'transmission')!.complaints).toBeGreaterThan(0);
  });

  it('ranks the model years with the most complaints about a part, worst first', () => {
    const ranking = problemRanking('transmission', { body: 'suv', from: 2015, limit: 20 })!;
    expect(ranking.area.label).toBe('Transmission and drivetrain');
    expect(ranking.rows.length).toBeGreaterThan(0);
    expect(ranking.rows.length).toBeLessThanOrEqual(20);
    expect(ranking.matched).toBeGreaterThanOrEqual(ranking.rows.length);
    for (const [i, row] of ranking.rows.entries()) {
      expect(row.year).toBeGreaterThanOrEqual(2015);
      expect(row.bodyStyles).toContain('suv');
      expect(row.count).toBeLessThanOrEqual(row.total);
      expect(row.path).toMatch(/^\/(models|car)\//);
      if (i > 0) expect(row.count).toBeLessThanOrEqual(ranking.rows[i - 1].count);
    }
  });

  it('ranks one model’s years alone', () => {
    const ranking = problemRanking('transmission', { model: 'toyota/rav4' })!;
    expect(ranking.rows.length).toBeGreaterThan(0);
    expect(ranking.rows.every((row) => row.modelPath === '/models/toyota/rav4')).toBe(true);
  });

  it('answers an unknown problem with nothing', () => {
    expect(problemRanking('flux-capacitor')).toBeNull();
  });
});
