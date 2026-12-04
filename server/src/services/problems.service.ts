/**
 * Search by problem: the model years owners complained of most about one
 * part, transmission, engine, A/C and the rest, from NHTSA's complaint
 * records. Each model year's record keeps its five parts complained of most,
 * so a year where a part is a small share of its complaints counts none for
 * it; the years that lead a ranking always have it among their five.
 */
import { PROBLEM_AREAS, problemArea, type ProblemArea } from '../shared/problem-areas.js';
import { familyYearPath, modelFamilyYears, type ModelFamilyYear } from './car.service.js';
import { complaintsFor } from './safety-records.service.js';
import type { BodyStyle } from '../types/car.types.js';
import type { ProblemAreaSummary, ProblemRanking, ProblemRow } from '../types/problems.types.js';

export type { ProblemAreaSummary, ProblemRanking, ProblemRow };

let cache: { source: ModelFamilyYear[]; rows: Map<string, ProblemRow[]> } | null = null;

function rowsFor(area: ProblemArea): ProblemRow[] {
  const source = modelFamilyYears();
  if (cache?.source !== source) cache = { source, rows: new Map() };
  const held = cache.rows.get(area.slug);
  if (held) return held;
  const parts = new Set(area.parts);
  const rows: ProblemRow[] = [];
  for (const entry of source) {
    const record = complaintsFor(entry.key, entry.year);
    if (!record) continue;
    const count = record.parts
      .filter(([part]) => parts.has(part))
      .reduce((sum, [, n]) => sum + n, 0);
    if (!count) continue;
    rows.push({
      make: entry.make,
      name: entry.name,
      year: entry.year,
      path: familyYearPath(entry),
      modelPath: entry.modelPath,
      count,
      total: record.complaints,
      bodyStyles: [...new Set(entry.cars.map((car) => car.bodyStyle))],
    });
  }
  rows.sort((a, b) => b.count - a.count || b.year - a.year);
  cache.rows.set(area.slug, rows);
  return rows;
}

export function problemAreas(): ProblemAreaSummary[] {
  return PROBLEM_AREAS.map((area) => {
    const rows = rowsFor(area);
    return {
      slug: area.slug,
      label: area.label,
      complaints: rows.reduce((sum, row) => sum + row.count, 0),
      years: rows.length,
    };
  });
}

export function problemRanking(
  slug: string,
  filters: {
    body?: string;
    from?: number;
    to?: number;
    limit?: number;
    /** One model's years only, by its page: "toyota/rav4". */
    model?: string;
  } = {},
): ProblemRanking | null {
  const area = problemArea(slug);
  if (!area) return null;
  const { body, from, to, limit = 50, model } = filters;
  const modelPath = model ? `/models/${model}` : undefined;
  const rows = rowsFor(area).filter(
    (row) =>
      (!body || row.bodyStyles.includes(body as BodyStyle)) &&
      (!from || row.year >= from) &&
      (!to || row.year <= to) &&
      (!modelPath || row.modelPath === modelPath),
  );
  return {
    area: { slug: area.slug, label: area.label },
    rows: rows.slice(0, Math.min(Math.max(limit, 1), 100)),
    matched: rows.length,
  };
}
