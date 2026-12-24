import type {
  CarDashboard,
  ModelOverview,
  ModelYearOverview,
  SearchQuery,
  SearchResults,
} from '../types/car.types';
import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  createApiClient,
  withNotices,
  type RequestOptions,
} from './http';

/**
 * The calls the first page load makes: the search box's, a page's data
 * started before its code arrives (utils/prefetch.ts), the visit count, the
 * addresses a saved car keeps offline. The rest live in services/api.ts,
 * which loads with the pages and re-exports these: pages import from there.
 */
export const client = createApiClient({ baseUrl: API_BASE_URL, timeoutMs: API_TIMEOUT_MS });

/** Car IDs are slugs today; encode anyway so an odd one cannot reshape the path. */
export const carPath = (id: string) => `/cars/${encodeURIComponent(id)}`;

export interface SiteVisitStats {
  visits: number;
  /** False when the server cannot persist the count across restarts. */
  durable: boolean;
}

export function toVisitStats(payload: unknown): SiteVisitStats {
  const data = (payload ?? {}) as { visits?: unknown; durable?: unknown };
  return {
    visits: Number(data.visits) || 0,
    // Absent `durable` means an older server; assume not durable rather than
    // presenting a number we cannot stand behind.
    durable: data.durable === true,
  };
}

/** Record one visit for this browser session; returns updated total. */
export async function recordSiteVisit(): Promise<SiteVisitStats> {
  return toVisitStats(await client.post('/stats/visit'));
}

export async function getCarDashboard(
  id: string,
  region?: string,
  /** The visitor's own yearly distance, km, when they set one. */
  annualKm?: number | null,
): Promise<CarDashboard> {
  return client.get(dashboardPath(id, region, annualKm));
}

/** A car's page data: with the region, the visitor's own distance, and the notices in French. */
export function dashboardPath(id: string, region?: string, annualKm?: number | null): string {
  const params = new URLSearchParams();
  if (region) params.set('region', region);
  if (annualKm) params.set('km', String(annualKm));
  const query = params.toString();
  return withNotices(`${carPath(id)}/dashboard${query ? `?${query}` : ''}`);
}

/**
 * What a saved car's page and the garage read, as the browser asks for them:
 * the addresses the service worker keeps for use with no signal.
 */
export function savedCarUrls(id: string, region: string, annualKm: number | null): string[] {
  return [
    `${API_BASE_URL}${dashboardPath(id, region, annualKm)}`,
    `${API_BASE_URL}${carPath(id)}/records`,
  ];
}

/**
 * Search cars with filters
 */
export async function searchCars(
  query: SearchQuery,
  options?: RequestOptions,
): Promise<SearchResults> {
  return client.post('/cars/search', query, options);
}

/**
 * Get all makes
 */
export async function getMakes(): Promise<string[]> {
  return client.get('/cars/makes');
}

/**
 * Get models by make
 */
export async function getModelsByMake(make: string): Promise<string[]> {
  return client.get(`/cars/makes/${encodeURIComponent(make)}/models`);
}

/**
 * A model across every year on file, for its page: ("toyota", "camry").
 */
export async function getModelOverview(
  make: string,
  model: string,
  options?: RequestOptions,
): Promise<ModelOverview> {
  return client.get(
    `/cars/models/${encodeURIComponent(make)}/${encodeURIComponent(model)}`,
    options,
  );
}

/**
 * One model year with several configurations: ("honda", "civic", 2024).
 */
export async function getModelYearOverview(
  make: string,
  model: string,
  year: number,
  options?: RequestOptions,
): Promise<ModelYearOverview> {
  return client.get(
    `/cars/models/${encodeURIComponent(make)}/${encodeURIComponent(model)}/${year}`,
    options,
  );
}
