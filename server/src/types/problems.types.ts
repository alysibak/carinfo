import type { BodyStyle } from './car.types.js';

/** One model year on a problem's ranking: /api/problems/transmission. */
export interface ProblemRow {
  make: string;
  name: string;
  year: number;
  /** The year's page. */
  path: string;
  /** The model's page. */
  modelPath: string;
  /** Owner complaints about the part. */
  count: number;
  /** All the year's owner complaints. */
  total: number;
  bodyStyles: BodyStyle[];
}

export interface ProblemRanking {
  area: { slug: string; label: string };
  rows: ProblemRow[];
  /** Model years with any complaint about it, after the filters. */
  matched: number;
}

/** A problem area on /api/problems, with its counts across every model year. */
export interface ProblemAreaSummary {
  slug: string;
  label: string;
  complaints: number;
  /** Model years with any complaint about it. */
  years: number;
}
