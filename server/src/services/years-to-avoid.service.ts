/**
 * Years to avoid: each model's years with the most owner complaints against
 * its other years, and its best years, by the rules its model page uses
 * (shared/year-verdict.ts). The index weighs every model at once from the
 * records alone; a model's own page adds what each year to avoid was about.
 */
import { yearVerdict, type VerdictYearInput, type YearVerdict } from '../shared/year-verdict.js';
import { avoidPageOf } from '../shared/avoid-path.js';
import {
  getModelYears,
  modelFamilyYears,
  type ModelFamilyYear,
  type ModelYears,
} from './car.service.js';
import { canadianRecallsFor, complaintsFor, recordDates } from './safety-records.service.js';
import type { ModelYearSummary } from '../types/car.types.js';
import type {
  AvoidIndexModel,
  ModelYearsToAvoid,
  WorstYear,
  YearsToAvoidIndex,
} from '../types/years-to-avoid.types.js';

export type { AvoidIndexModel, ModelYearsToAvoid, WorstYear, YearsToAvoidIndex };

/** The worst years on record the index lists. */
const WORST_SHOWN = 12;
/**
 * A year makes that list only against a model with a real baseline: next to
 * a typical year of two complaints, twenty is "ten times" and means little.
 */
const WORST_MIN_TYPICAL = 15;
const WORST_MIN_COMPLAINTS = 150;
/** The parts of a year to avoid its page lists. */
const PARTS_SHOWN = 5;

/** How many typical years' complaints, to one decimal: 4.2. None against a typical year of none. */
const timesOf = (complaints: number, typical: number): number =>
  typical > 0 ? Math.round((complaints / typical) * 10) / 10 : 0;

const asOf = () => {
  const day = recordDates().complaints;
  return day ? { asOf: day } : {};
};

/** A model year with its records, for the verdict. */
export interface VerdictRow extends VerdictYearInput {
  entry: ModelFamilyYear;
}

/** A model page's years with their records, and its verdict where it has enough years. */
export interface ModelVerdict {
  modelPath: string;
  rows: VerdictRow[];
  verdict: YearVerdict<VerdictRow> | null;
}

let verdictCache: { source: ModelFamilyYear[]; value: ModelVerdict[] } | null = null;

/**
 * Every model page's years with their owner complaints and recalls, and its
 * verdict, weighed from the records alone (no rivals, no overview): for the
 * pages across every model. Built once a load of the data.
 */
export function modelVerdicts(): ModelVerdict[] {
  const source = modelFamilyYears();
  if (verdictCache?.source === source) return verdictCache.value;
  const byModel = new Map<string, VerdictRow[]>();
  for (const entry of source) {
    const record = complaintsFor(entry.key, entry.year);
    const recalls = canadianRecallsFor(entry.key, entry.year)?.length;
    const rows = byModel.get(entry.modelPath) ?? [];
    rows.push({
      year: entry.year,
      entry,
      ...(record ? { complaints: record.complaints } : {}),
      ...(recalls != null ? { recalls } : {}),
    });
    byModel.set(entry.modelPath, rows);
  }
  const value = [...byModel].map(([modelPath, rows]) => ({
    modelPath,
    rows,
    verdict: yearVerdict(rows),
  }));
  verdictCache = { source, value };
  return value;
}

let indexCache: { source: ModelVerdict[]; value: YearsToAvoidIndex } | null = null;

/** Every model with a verdict, A to Z, and the worst years on record across them. */
export function yearsToAvoidIndex(): YearsToAvoidIndex {
  const source = modelVerdicts();
  if (indexCache?.source === source) return indexCache.value;

  const models: AvoidIndexModel[] = [];
  const worst: WorstYear[] = [];
  for (const { modelPath, rows, verdict } of source) {
    if (!verdict || (!verdict.avoid.length && !verdict.best.length)) continue;
    const { make, name } = rows[0].entry;
    const page = avoidPageOf(modelPath);
    models.push({
      make,
      name,
      page,
      avoid: verdict.avoid.map(({ row }) => ({
        year: row.year,
        times: timesOf(row.complaints!, verdict.typical),
      })),
      best: verdict.best.map((row) => row.year),
    });
    // Each model's worst year once: a model's run of bad years would crowd the list.
    const [first] = verdict.avoid;
    if (
      first &&
      verdict.typical >= WORST_MIN_TYPICAL &&
      first.row.complaints! >= WORST_MIN_COMPLAINTS
    ) {
      worst.push({
        make,
        name,
        page,
        year: first.row.year,
        complaints: first.row.complaints!,
        times: timesOf(first.row.complaints!, verdict.typical),
      });
    }
  }
  models.sort((a, b) => a.make.localeCompare(b.make) || a.name.localeCompare(b.name));
  worst.sort((a, b) => b.times - a.times || b.complaints - a.complaints);

  const value: YearsToAvoidIndex = { models, worst: worst.slice(0, WORST_SHOWN), ...asOf() };
  indexCache = { source, value };
  return value;
}

/** A year's own page where it has several versions, else its one car's: as the model page links it. */
const yearPath = (overview: ModelYears, row: ModelYearSummary) =>
  row.configurations >= 2 ? `${overview.path}/${row.year}` : `/car/${row.carId}`;

/**
 * One model's years to avoid, each with what owners complained of, its
 * recalls in Canada and NHTSA's open investigations that cover it; its best
 * years; the years too new to judge; and every year's count for the chart.
 * Null for a model not on file; a model with too few years on record has
 * none to avoid, and says so.
 */
export function modelYearsToAvoid(makeSlug: string, modelSlug: string): ModelYearsToAvoid | null {
  const overview = getModelYears(makeSlug, modelSlug);
  if (!overview) return null;
  const verdict = yearVerdict(overview.years, {
    generationStarts: overview.generations.map((generation) => generation.from),
  });
  const line = modelFamilyYears().find((entry) => entry.modelPath === overview.path)?.key;
  const covering = (year: number) =>
    (overview.investigations ?? [])
      .filter((record) => record.years.some(([from, to]) => year >= from && year <= to))
      .map(({ id, subject }) => ({ id, subject }));
  const brief = (row: ModelYearSummary) => ({
    year: row.year,
    path: yearPath(overview, row),
    ...(row.complaints != null ? { complaints: row.complaints } : {}),
    ...(row.recalls != null ? { recalls: row.recalls } : {}),
  });

  const avoid = (verdict?.avoid ?? []).map(({ row, firstOfGeneration }) => ({
    ...brief(row),
    complaints: row.complaints!,
    times: timesOf(row.complaints!, verdict!.typical),
    parts: (line ? complaintsFor(line, row.year)?.parts : undefined)?.slice(0, PARTS_SHOWN) ?? [],
    firstOfGeneration,
    investigations: covering(row.year),
  }));
  const standing = new Map<number, 'avoid' | 'best' | 'too-new'>([
    ...(verdict?.tooNew ?? []).map((row) => [row.year, 'too-new'] as const),
    ...(verdict?.best ?? []).map((row) => [row.year, 'best'] as const),
    ...avoid.map((row) => [row.year, 'avoid'] as const),
  ]);

  return {
    make: overview.make,
    name: overview.name,
    modelPath: overview.path,
    page: avoidPageOf(overview.path),
    typical: verdict?.typical ?? 0,
    weighed: verdict?.weighed ?? 0,
    avoid,
    best: (verdict?.best ?? []).map(brief),
    tooNew: (verdict?.tooNew ?? []).map(brief),
    ...(verdict?.since ? { since: verdict.since } : {}),
    // The years weighed: a 1996 Caravan's 2,560 complaints stood among them
    // unjudged, taller than the 2008 the page called the worst.
    years: overview.years
      .filter((row) => row.complaints != null && row.year >= (verdict?.since ?? 0))
      .map((row) => {
        const mark = standing.get(row.year);
        return { ...brief(row), ...(mark ? { standing: mark } : {}) };
      }),
    ...asOf(),
  };
}
