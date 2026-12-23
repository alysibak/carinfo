import { describe, expect, it } from 'vitest';
import { yearStanding, yearVerdict } from './year-verdict.js';

const row = (year: number, complaints?: number, extra: Record<string, unknown> = {}) => ({
  year,
  complaints,
  ...extra,
});

describe('yearVerdict', () => {
  const years = [
    row(2026, 2),
    row(2025, 40),
    row(2024, 90),
    row(2023, 30),
    row(2022, 25),
    row(2021, 120),
    row(2020, 400, { complaintPart: 'POWER TRAIN' }),
    row(2019, 110),
    row(2018, 100),
    row(2017, 900, { complaintPart: 'ENGINE' }),
    row(2016, 105),
  ];

  it('flags the years with twice the model’s middle count, worst first', () => {
    const verdict = yearVerdict(years, { now: 2026, generationStarts: [2017] })!;
    expect(verdict.avoid.map(({ row: r }) => r.year)).toEqual([2017, 2020]);
    expect(verdict.avoid[0].firstOfGeneration).toBe(true);
    expect(verdict.avoid[1].firstOfGeneration).toBe(false);
  });

  it('names its best bets among the settled years, newest first', () => {
    const verdict = yearVerdict(years, { now: 2026 })!;
    expect(verdict.best.map((r) => r.year)).toEqual([2023, 2022]);
  });

  it('leaves the last three model years to be judged later', () => {
    const verdict = yearVerdict(years, { now: 2026 })!;
    expect(verdict.tooNew.map((r) => r.year)).toEqual([2026, 2025, 2024]);
    expect(verdict.weighed).toBe(8);
  });

  it('keeps a year with more recalls than most out of the best bets', () => {
    const recalled = years.map((r) =>
      r.year === 2023 ? { ...r, recalls: 9 } : { ...r, recalls: 1 },
    );
    const verdict = yearVerdict(recalled, { now: 2026 })!;
    expect(verdict.best.map((r) => r.year)).toEqual([2022]);
  });

  it('says nothing with too few years on file, and skips years without records', () => {
    expect(yearVerdict([row(2020, 10), row(2019, 20)], { now: 2026 })).toBeNull();
    expect(yearVerdict([row(2020), row(2019), row(2018), row(2017)], { now: 2026 })).toBeNull();
  });

  it('flags nothing under 20 complaints, however a quiet model’s years compare', () => {
    const quiet = [row(2020, 1), row(2019, 0), row(2018, 12), row(2017, 1)];
    expect(yearVerdict(quiet, { now: 2026 })!.avoid).toEqual([]);
  });

  // A 1996 Caravan's 2,560 complaints went unweighed, and its page said the
  // 2008's 1,595 were the most.
  it('says from which year it weighs, where a model has older years', () => {
    expect(yearVerdict(years, { now: 2026 })!.since).toBeUndefined();
    const older = [...years, row(2001, 5000), row(1999, 3000)];
    const verdict = yearVerdict(older, { now: 2026 })!;
    expect(verdict.since).toBe(2002);
    expect(verdict.avoid.map(({ row }) => row.year)).not.toContain(2001);
  });

  it('says where one year stands, as the model page lists it', () => {
    const options = { now: 2026, generationStarts: [2017] };
    expect(yearStanding(years, 2017, options)).toBe('avoid');
    expect(yearStanding(years, 2023, options)).toBe('best');
    expect(yearStanding(years, 2025, options)).toBe('too-new');
    expect(yearStanding(years, 2019, options)).toBe('even');
    // Not on file, or a model with no verdict: nothing to say.
    expect(yearStanding(years, 1990, options)).toBeUndefined();
    expect(yearStanding([row(2020, 10), row(2019, 20)], 2020, options)).toBeUndefined();
  });
});
