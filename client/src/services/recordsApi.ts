import type { ProblemAreaSummary, ProblemRanking } from '@carinfo/types/problems.types';
import type {
  InvestigationFeed,
  RecallFeed,
  RecallFeedItem,
  RecallReport,
} from '@carinfo/types/records.types';
import type { ModelYearsToAvoid, YearsToAvoidIndex } from '@carinfo/types/years-to-avoid.types';
import type { BestUsedIndex, BestUsedList } from '@carinfo/types/best-used.types';
import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  createApiClient,
  withNotices,
  type RequestOptions,
} from './http';

/**
 * The records pages' calls: search by problem, the latest recalls in Canada,
 * the yearly recall report, NHTSA's open investigations, years to avoid. Kept
 * apart from services/api.ts, which the first page load carries, so they load
 * with their pages.
 */
const api = createApiClient({ baseUrl: API_BASE_URL, timeoutMs: API_TIMEOUT_MS });

/** The problem areas owners complain of, each with its count across every model year. */
export async function getProblemAreas(options?: RequestOptions): Promise<ProblemAreaSummary[]> {
  return api.get('/problems', options);
}

/** The model years owners complained of most about one problem area. */
export async function getProblemRanking(
  area: string,
  filters: { body?: string; from?: number; model?: string },
  options?: RequestOptions,
): Promise<ProblemRanking> {
  const params = new URLSearchParams();
  if (filters.body) params.set('body', filters.body);
  if (filters.from) params.set('from', String(filters.from));
  if (filters.model) params.set('model', filters.model);
  const query = params.toString();
  return api.get(`/problems/${encodeURIComponent(area)}${query ? `?${query}` : ''}`, options);
}

/** The latest recalls in Canada, or a month's ("2026-11"), each with the models it covers. */
export async function getRecallFeed(month?: string, options?: RequestOptions): Promise<RecallFeed> {
  return api.get(
    withNotices(month ? `/records/recalls/${encodeURIComponent(month)}` : '/records/recalls'),
    options,
  );
}

/** A year's recall report ("2025"), or the latest year's. */
export async function getRecallReport(
  year?: string,
  options?: RequestOptions,
): Promise<RecallReport> {
  return api.get(
    withNotices(year ? `/records/report/${encodeURIComponent(year)}` : '/records/report'),
    options,
  );
}

/** NHTSA's open investigations, and those closed in the last year. */
export async function getInvestigationFeed(options?: RequestOptions): Promise<InvestigationFeed> {
  return api.get('/records/investigations', options);
}

/** The newest few recalls alone, each with its first models: the home page's list. */
export async function getLatestRecalls(
  limit: number,
  options?: RequestOptions,
): Promise<RecallFeedItem[]> {
  return api.get(withNotices(`/records/recalls/latest?limit=${limit}`), options);
}

/** Every model's years to avoid and best years, and the worst years on record. */
export async function getYearsToAvoid(options?: RequestOptions): Promise<YearsToAvoidIndex> {
  return api.get('/years-to-avoid', options);
}

/** One model's years to avoid ("toyota", "rav4"), with what each was about. */
export async function getModelYearsToAvoid(
  make: string,
  model: string,
  options?: RequestOptions,
): Promise<ModelYearsToAvoid> {
  return api.get(
    `/years-to-avoid/${encodeURIComponent(make)}/${encodeURIComponent(model)}`,
    options,
  );
}

/** Every budget list, with how many models each holds. */
export async function getBestUsedIndex(options?: RequestOptions): Promise<BestUsedIndex> {
  return api.get('/best-used', options);
}

/** One budget list: "suvs-under-15000". */
export async function getBestUsed(slug: string, options?: RequestOptions): Promise<BestUsedList> {
  return api.get(`/best-used/${encodeURIComponent(slug)}`, options);
}
