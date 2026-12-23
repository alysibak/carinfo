/**
 * Which year of a model to buy, from its own records: each model year's
 * owner complaints to NHTSA (and recalls in Canada) against the model's
 * other years. A model's years are compared with each other, never with
 * other models, as sales differ between models far more than between a
 * model's years.
 *
 * - Weighed: the settled years of the last twenty-five. A page says from
 *   which year, where the model has older ones.
 * - Too new to judge: the last three model years, whose complaints are still
 *   coming in (most arrive in a car's first few years).
 * - Watch out for: a year with at least twice the model's middle count of
 *   complaints, and at least 20, worst first; three at most.
 * - Best bets: a year of the last fifteen with at most 60% of the middle
 *   count, and no more recalls than the middle year; the newest first, three
 *   at most.
 *
 * Shared by the model page and its server-rendered summary, so both say the
 * same.
 */

export interface VerdictYearInput {
  year: number;
  /** Owner complaints to NHTSA; undefined where the records are not matched. */
  complaints?: number;
  /** Recalls in Canada; undefined where not matched. */
  recalls?: number;
  /** The part complained of most, by NHTSA's name. */
  complaintPart?: string;
}

export interface YearVerdict<T extends VerdictYearInput = VerdictYearInput> {
  best: T[];
  avoid: Array<{ row: T; firstOfGeneration: boolean }>;
  tooNew: T[];
  /** How many years were weighed. */
  weighed: number;
  /** A typical year's owner complaints: the middle of the years weighed. */
  typical: number;
  /**
   * The first year weighed, where the model has older years on record: the
   * verdict says nothing of those, and a page says so.
   */
  since?: number;
}

/** Complaints keep coming in for about three years after a model year goes on sale. */
const SETTLE_YEARS = 3;
/** A buyer of a used car looks back about this far. */
const BEST_WITHIN_YEARS = 15;
const WEIGH_WITHIN_YEARS = 25;

function middle(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
}

export function yearVerdict<T extends VerdictYearInput>(
  years: T[],
  options: { generationStarts?: number[]; now?: number } = {},
): YearVerdict<T> | null {
  const now = options.now ?? new Date().getFullYear();
  const known = years.filter((row) => row.complaints != null);
  const settled = now - SETTLE_YEARS + 1;
  const tooNew = known.filter((row) => row.year >= settled).sort((a, b) => b.year - a.year);
  const oldest = now - WEIGH_WITHIN_YEARS + 1;
  const weighed = known.filter((row) => row.year < settled && row.year >= oldest);
  if (weighed.length < 3) return null;
  const since = known.some((row) => row.year < oldest) ? oldest : undefined;

  const mid = middle(weighed.map((row) => row.complaints!));
  const midRecalls = middle(weighed.map((row) => row.recalls ?? 0));
  const starts = new Set(options.generationStarts ?? []);

  const avoid = weighed
    .filter((row) => row.complaints! >= Math.max(20, mid * 2))
    .sort((a, b) => b.complaints! - a.complaints! || b.year - a.year)
    .slice(0, 3)
    .map((row) => ({ row, firstOfGeneration: starts.has(row.year) }));
  const avoided = new Set(avoid.map(({ row }) => row.year));

  const best = weighed
    .filter(
      (row) =>
        row.year > now - BEST_WITHIN_YEARS &&
        !avoided.has(row.year) &&
        row.complaints! <= mid * 0.6 &&
        (row.recalls ?? 0) <= midRecalls,
    )
    .sort((a, b) => b.year - a.year)
    .slice(0, 3);

  return {
    best,
    avoid,
    tooNew: tooNew.slice(0, 3),
    weighed: weighed.length,
    typical: mid,
    ...(since ? { since } : {}),
  };
}

/** Where one year stands in its model's verdict. */
export type YearStanding = 'best' | 'avoid' | 'too-new' | 'even';

/**
 * Where one year stands in its model's verdict, as the model page lists it:
 * one of its best bets, one to watch out for, too new to judge, or weighed
 * and neither. Undefined where the model has no verdict or the year was not
 * weighed (too old, or its records not matched).
 */
export function yearStanding<T extends VerdictYearInput>(
  years: T[],
  year: number,
  options: { generationStarts?: number[]; now?: number } = {},
): YearStanding | undefined {
  const now = options.now ?? new Date().getFullYear();
  const verdict = yearVerdict(years, options);
  if (!verdict) return undefined;
  if (year >= now - SETTLE_YEARS + 1) return 'too-new';
  if (verdict.avoid.some(({ row }) => row.year === year)) return 'avoid';
  if (verdict.best.some((row) => row.year === year)) return 'best';
  const row = years.find((entry) => entry.year === year);
  return row?.complaints != null && year > now - WEIGH_WITHIN_YEARS ? 'even' : undefined;
}
