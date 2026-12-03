import { familyYearPath, modelFamilyYears, type ModelFamilyYear } from './car.service.js';
import { allCanadianRecalls, allInvestigations, recordDates } from './safety-records.service.js';
import type {
  CoveredModel,
  InvestigationFeed,
  RecallFeed,
  RecallFeedItem,
  RecallMonth,
} from '../types/records.types.js';

export type * from '../types/records.types.js';

/**
 * The records as feeds rather than by car: the latest recalls in Canada and
 * each month's, and NHTSA's open investigations, each with the models it
 * covers and their pages. Built from the same files as the car pages, which
 * the Public data workflow refreshes.
 */

/** A recall or an investigation lists this many models; the rest are counted. */
const MODELS_SHOWN = 12;
/** The latest recalls page lists this many. */
const LATEST = 40;
/** Closed investigations are listed for a year after they close. */
const CLOSED_WITHIN_DAYS = 365;

let lookup: {
  source: ModelFamilyYear[];
  models: Map<string, { make: string; name: string; modelPath: string }>;
  yearPaths: Map<string, string>;
} | null = null;

function siteModels() {
  const entries = modelFamilyYears();
  if (lookup?.source === entries) return lookup;
  const models = new Map<string, { make: string; name: string; modelPath: string }>();
  const yearPaths = new Map<string, string>();
  for (const entry of entries) {
    if (!models.has(entry.key)) {
      models.set(entry.key, { make: entry.make, name: entry.name, modelPath: entry.modelPath });
    }
    yearPaths.set(`${entry.key}|${entry.year}`, familyYearPath(entry));
  }
  lookup = { source: entries, models, yearPaths };
  return lookup;
}

/** Consecutive years as runs: 2003, 2004, 2005, 2008 → [[2003, 2005], [2008, 2008]]. */
export function yearRuns(years: number[]): Array<[number, number]> {
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];
  for (const year of sorted) {
    const last = runs[runs.length - 1];
    if (last && year === last[1] + 1) last[1] = year;
    else runs.push([year, year]);
  }
  return runs;
}

/** "toyota|land cruiser" → Toyota, Land Cruiser: where the site has no page for the line. */
const titleCase = (text: string) => text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

/**
 * The line-years a record covers ("toyota|corolla|2005") as models with their
 * years, by make and name, each to its page: the year's where it covers one
 * year, else the model's. The first dozen; the rest counted.
 */
export function coveredModels(
  lines: string[],
  shown = MODELS_SHOWN,
): { models: CoveredModel[]; moreModels: number } {
  const { models, yearPaths } = siteModels();
  const yearsByLine = new Map<string, number[]>();
  for (const key of lines) {
    const cut = key.lastIndexOf('|');
    const year = Number(key.slice(cut + 1));
    if (cut < 0 || !Number.isInteger(year)) continue;
    const line = key.slice(0, cut);
    const years = yearsByLine.get(line);
    if (years) years.push(year);
    else yearsByLine.set(line, [year]);
  }
  const all = [...yearsByLine].map(([line, years]): CoveredModel => {
    const model = models.get(line);
    const runs = yearRuns(years);
    const single = runs.length === 1 && runs[0][0] === runs[0][1];
    const path = model
      ? ((single ? yearPaths.get(`${line}|${runs[0][0]}`) : undefined) ?? model.modelPath)
      : undefined;
    const [make, name = ''] = line.split('|');
    return {
      make: model?.make ?? titleCase(make),
      name: model?.name ?? titleCase(name),
      years: runs,
      ...(path ? { path } : {}),
    };
  });
  all.sort((a, b) => a.make.localeCompare(b.make) || a.name.localeCompare(b.name));
  return { models: all.slice(0, shown), moreModels: Math.max(0, all.length - shown) };
}

let monthsCache: { source: unknown; months: RecallMonth[] } | null = null;

/** Every month with recalls on file, newest first, with how many. */
export function recallMonths(): RecallMonth[] {
  const all = allCanadianRecalls();
  if (monthsCache?.source === all) return monthsCache.months;
  const counts = new Map<string, number>();
  for (const recall of all) {
    const month = recall.date.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(month)) counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  const months = [...counts]
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => b.month.localeCompare(a.month));
  monthsCache = { source: all, months };
  return months;
}

export const isMonth = (month: string) => /^\d{4}-(?:0[1-9]|1[0-2])$/.test(month);

/**
 * The latest recalls in Canada, or a month's ("2026-11"), newest first, each
 * with the models it covers. Null for a month with none on file.
 */
export function recallFeed(month?: string): RecallFeed | null {
  if (month !== undefined && !isMonth(month)) return null;
  const all = allCanadianRecalls();
  const list = month ? all.filter((recall) => recall.date.startsWith(month)) : all.slice(0, LATEST);
  if (month && !list.length) return null;
  const asOf = recordDates().recalls;
  return {
    ...(month ? { month } : {}),
    recalls: list.map(({ lines, ...recall }) => ({ ...recall, ...coveredModels(lines) })),
    months: recallMonths(),
    ...(asOf ? { asOf } : {}),
  };
}

/** The newest recalls on their own, each with its first few models: the home page's list. */
export function latestRecalls(limit = 5, models = 3): RecallFeedItem[] {
  return allCanadianRecalls()
    .slice(0, Math.min(Math.max(1, limit), 12))
    .map(({ lines, ...recall }) => ({ ...recall, ...coveredModels(lines, models) }));
}

/**
 * NHTSA's investigations still open, newest first, and those closed in the
 * last year with what came of them, each with the models it covers.
 */
export function investigationFeed(now = new Date()): InvestigationFeed {
  const since = new Date(now.getTime() - CLOSED_WITHIN_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const all = allInvestigations();
  const item = ({ lines, ...record }: (typeof all)[number]) => ({
    ...record,
    ...coveredModels(lines),
  });
  const asOf = recordDates().investigations;
  return {
    open: all.filter((record) => !record.closed).map(item),
    closed: all
      .filter((record) => record.closed && record.closed >= since)
      .sort((a, b) => b.closed!.localeCompare(a.closed!))
      .map(item),
    ...(asOf ? { asOf } : {}),
  };
}
