import type { ProblemAreaSummary, ProblemRanking } from '@carinfo/types/problems.types';
import type {
  BestSellers,
  Matchup,
  VsPage,
  MakeIndexEntry,
  MakeOverview,
  CarRecordsSummary,
  CarDashboard,
  CarSpecs,
  ModelLineSummary,
  ModelOverview,
  ModelYearOverview,
  SearchQuery,
  SearchResults,
} from '../types/car.types';
import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  createApiClient,
  isHttpError,
  type RequestOptions,
} from './http';

import type {
  VehicleIndex,
  VehicleKindPage,
  VehicleMakePage,
  VehicleModelPage,
  VehicleSearchResult,
} from '../types/vehicle.types';

const api = createApiClient({ baseUrl: API_BASE_URL, timeoutMs: API_TIMEOUT_MS });

/** Car IDs are slugs today; encode anyway so an odd one cannot reshape the path. */
const carPath = (id: string) => `/cars/${encodeURIComponent(id)}`;

/**
 * Get all makes
 */
export async function getMakes(): Promise<string[]> {
  return api.get('/cars/makes');
}

/**
 * Get models by make
 */
export async function getModelsByMake(make: string): Promise<string[]> {
  return api.get(`/cars/makes/${encodeURIComponent(make)}/models`);
}

/**
 * A make's model lines with pages, the newest first, for the filter's model picker.
 */
export async function getModelLines(make: string): Promise<ModelLineSummary[]> {
  return api.get(`/cars/makes/${encodeURIComponent(make)}/lines`);
}

/**
 * A model across every year on file, for its page: ("toyota", "camry").
 */
export async function getModelOverview(
  make: string,
  model: string,
  options?: RequestOptions,
): Promise<ModelOverview> {
  return api.get(`/cars/models/${encodeURIComponent(make)}/${encodeURIComponent(model)}`, options);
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
  return api.get(
    `/cars/models/${encodeURIComponent(make)}/${encodeURIComponent(model)}/${year}`,
    options,
  );
}

/**
 * Canada's best sellers, each with its model's newest year on file.
 */
/** The problem areas owners complain of, each with its count across every model year. */
export async function getProblemAreas(options?: RequestOptions): Promise<ProblemAreaSummary[]> {
  return api.get('/problems', options);
}

/** The model years owners complained of most about one problem area. */
export async function getProblemRanking(
  area: string,
  filters: { body?: string; from?: number },
  options?: RequestOptions,
): Promise<ProblemRanking> {
  const params = new URLSearchParams();
  if (filters.body) params.set('body', filters.body);
  if (filters.from) params.set('from', String(filters.from));
  const query = params.toString();
  return api.get(`/problems/${encodeURIComponent(area)}${query ? `?${query}` : ''}`, options);
}

export async function getBestSellers(options?: RequestOptions): Promise<BestSellers> {
  return api.get('/cars/popular', options);
}

/**
 * Rivals to compare in one tap, the same model year of each.
 */
export async function getMatchups(options?: RequestOptions): Promise<Matchup[]> {
  return api.get('/cars/matchups', options);
}

/** Every make with model pages, A to Z. */
export async function getMakeIndex(): Promise<MakeIndexEntry[]> {
  return api.get('/cars/make-index');
}

/** A make's models, on sale first: "toyota". */
export async function getMakeOverview(make: string): Promise<MakeOverview> {
  return api.get(`/cars/makes/${encodeURIComponent(make)}/overview`);
}

/** Motorcycles, motorhomes, trailers and the other kinds past the cars, with their counts. */
export async function getVehicleIndex(): Promise<VehicleIndex> {
  return api.get('/vehicles');
}

/** A kind's makes: "motorcycles". */
export async function getVehicleKind(kind: string): Promise<VehicleKindPage> {
  return api.get(`/vehicles/${encodeURIComponent(kind)}`);
}

/** A make's models of a kind: "motorcycles", "harley-davidson". */
export async function getVehicleMake(kind: string, make: string): Promise<VehicleMakePage> {
  return api.get(`/vehicles/${encodeURIComponent(kind)}/${encodeURIComponent(make)}`);
}

/** A model's recalls and complaints, year by year. */
export async function getVehicleModel(
  kind: string,
  make: string,
  model: string,
): Promise<VehicleModelPage> {
  return api.get(
    `/vehicles/${encodeURIComponent(kind)}/${encodeURIComponent(make)}/${encodeURIComponent(model)}`,
  );
}

/** Makes and models past the cars by name, of one kind or every kind. */
export async function searchVehicles(
  query: string,
  { kind, limit }: { kind?: string; limit?: number } = {},
): Promise<VehicleSearchResult[]> {
  const params = new URLSearchParams({ q: query });
  if (kind) params.set('kind', kind);
  if (limit) params.set('limit', String(limit));
  return api.get(`/vehicles/search?${params}`);
}

/** Two models head to head: "toyota-rav4-vs-honda-cr-v". */
export async function getVsPage(pair: string): Promise<VsPage> {
  return api.get(`/cars/vs/${encodeURIComponent(pair)}`);
}

/**
 * Search cars with filters
 */
export async function searchCars(
  query: SearchQuery,
  options?: RequestOptions,
): Promise<SearchResults> {
  return api.post('/cars/search', query, options);
}

export interface SearchSuggestion {
  id: string;
  label: string;
  sublabel?: string;
  query: string;
  /** A make or model past the cars: picked, it opens this page. */
  path?: string;
  vehicle?: Pick<VehicleSearchResult, 'kind' | 'type' | 'count' | 'first' | 'last'>;
}

export async function getSearchSuggestions(
  q = '',
  limit = 8,
  options?: RequestOptions,
): Promise<SearchSuggestion[]> {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  params.set('limit', String(limit));
  return api.get(`/cars/search/suggestions?${params.toString()}`, options);
}

export interface SiteVisitStats {
  visits: number;
  /** False when the server cannot persist the count across restarts. */
  durable: boolean;
}

function toVisitStats(payload: unknown): SiteVisitStats {
  const data = (payload ?? {}) as { visits?: unknown; durable?: unknown };
  return {
    visits: Number(data.visits) || 0,
    // Absent `durable` means an older server; assume not durable rather than
    // presenting a number we cannot stand behind.
    durable: data.durable === true,
  };
}

export async function getSiteVisitCount(): Promise<SiteVisitStats> {
  return toVisitStats(await api.get('/stats/site'));
}

/** Record one visit for this browser session; returns updated total. */
export async function recordSiteVisit(): Promise<SiteVisitStats> {
  return toVisitStats(await api.post('/stats/visit'));
}

/**
 * Get car by ID
 */
export async function getCarById(id: string): Promise<CarSpecs> {
  return api.get(carPath(id));
}

export async function getCarDashboard(
  id: string,
  region?: string,
  /** The visitor's own yearly distance, km, when they set one. */
  annualKm?: number | null,
): Promise<CarDashboard> {
  return api.get(`${carPath(id)}/dashboard${dashboardQuery(region, annualKm)}`);
}

/** The region, then the visitor's own distance: how a car's page data is asked for. */
function dashboardQuery(region?: string, annualKm?: number | null): string {
  const params = new URLSearchParams();
  if (region) params.set('region', region);
  if (annualKm) params.set('km', String(annualKm));
  const query = params.toString();
  return query ? `?${query}` : '';
}

/**
 * What a saved car's page and the garage read, as the browser asks for them:
 * the addresses the service worker keeps for use with no signal.
 */
export function savedCarUrls(id: string, region: string, annualKm: number | null): string[] {
  return [
    `${API_BASE_URL}${carPath(id)}/dashboard${dashboardQuery(region, annualKm)}`,
    `${API_BASE_URL}${carPath(id)}/records`,
  ];
}

/**
 * Get similar / cross-shopped vehicles for a car
 */
export async function getSimilarCars(id: string, limit = 6): Promise<CarSpecs[]> {
  return api.get(`${carPath(id)}/similar?limit=${limit}`);
}

/** The first picks of every curated shortlist, keyed by shortlist id. */
export async function getCollectionPreviews(): Promise<Record<string, CarSpecs[]>> {
  return api.get('/cars/collections/previews');
}

/** The model year's recalls and complaints in brief, for a saved car. */
export async function getCarRecords(id: string): Promise<CarRecordsSummary> {
  return api.get(`${carPath(id)}/records`);
}

/** Same year/make/model EPA configs (other trims/transmissions). */
// One request a car: the version list and the hybrid payback both ask.
const siblingRequests = new Map<string, Promise<CarSpecs[]>>();

export async function getSiblingConfigs(id: string, limit = 24): Promise<CarSpecs[]> {
  const key = `${id}:${limit}`;
  let request = siblingRequests.get(key);
  if (!request) {
    request = api.get<CarSpecs[]>(`${carPath(id)}/siblings?limit=${limit}`);
    siblingRequests.set(key, request);
    // A failed request is asked again next time.
    request.catch(() => siblingRequests.delete(key));
  }
  return request;
}

/**
 * Compare multiple cars
 */
export async function compareCars(ids: string[]): Promise<CarSpecs[]> {
  return api.post('/cars/compare', { ids });
}

/**
 * The server's own message for a failed request, when it sent one.
 *
 * Every API error body has the shape `{ success: false, error: string }`, so a
 * 4xx carries something the user can act on ("That doesn't look like a valid
 * VIN"). Network failures and 5xx bodies without a message return null, and the
 * caller falls back to its own copy.
 */
export function apiErrorMessage(error: unknown): string | null {
  if (!isHttpError(error)) return null;
  const body = error.body as { error?: unknown } | null;
  return typeof body?.error === 'string' && body.error.trim() ? body.error : null;
}

/** Shape of GET /cars/stats/overview (see computeStatistics on the server). */
export interface DatabaseStatistics {
  totalCars: number;
  /** Model lines: "Civic", "RAV4", across years and configurations. */
  totalModels: number;
  totalMakes: number;
  totalCountries: number;
  countries: string[];
  yearRange: { min: number; max: number };
  bodyStyles: Record<string, number>;
  fuelTypes: Record<string, number>;
  lastUpdated: string;
  dataSources: string[];
  provenanceCounts: { epa: number; nhtsa: number; estimated: number; curated: number };
  coverage: { fuelEconomy: number; nhtsaSafety: number; estimatedPrice: number };
}

/**
 * Get database statistics
 */
export async function getStatistics(): Promise<DatabaseStatistics> {
  return api.get('/cars/stats/overview');
}

export interface ChartPoint {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number;
  mpg: number;
  displacement: number;
  co2: number;
  bodyStyle: string;
  /** Plotted efficiency/emissions/engine fields come from EPA pipeline */
  ySource: 'epa' | 'estimated';
  /** X-axis price is always Ontario/CAD model estimate */
  priceIsEstimated: boolean;
}

export interface VinDecodeResult {
  vin: string;
  decodedClean: boolean;
  errorText?: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  series?: string;
  bodyClass?: string;
  vehicleType?: string;
  driveType?: string;
  doors?: number;
  engine: {
    hp?: number;
    hpFromKw?: boolean;
    kw?: number;
    cylinders?: number;
    displacementL?: number;
    configuration?: string;
    turbo?: boolean;
    fuelPrimary?: string;
    fuelSecondary?: string;
    electrification?: string;
    model?: string;
  };
  transmission?: string;
  transmissionSpeeds?: string;
  plantCountry?: string;
  plantCity?: string;
  manufacturer?: string;
  /**
   * The cars here the VIN is (server/src/services/vin-match.service.ts): one
   * where the VIN tells the model year's versions apart, else the ones it
   * fits; null where none of its model year is on file.
   */
  catalog?: {
    cars: CarSpecs[];
    /** What chose them: the VIN's engine, drive, body or gearbox, or only its model year. */
    basis: 'version' | 'year';
  } | null;
  /** Where no car here is it: its page among the motorcycles, trailers, buses and the rest. */
  other?: VehicleSearchResult;
}

/** Decode a VIN against NHTSA's free vPIC database. */
export async function decodeVin(vin: string, year?: number): Promise<VinDecodeResult> {
  const q = year ? `?year=${year}` : '';
  return api.get(`/vin/${encodeURIComponent(vin.trim())}${q}`);
}

export async function getChartPoints(params: {
  priceMin?: number;
  priceMax?: number;
  bodyStyles?: string[];
  yearMin?: number;
  yearMax?: number;
  limit?: number;
}): Promise<{ points: ChartPoint[]; total: number; returned: number }> {
  const query = new URLSearchParams();
  if (params.priceMin != null) query.set('priceMin', String(params.priceMin));
  if (params.priceMax != null) query.set('priceMax', String(params.priceMax));
  if (params.bodyStyles?.length) query.set('bodyStyles', params.bodyStyles.join(','));
  if (params.yearMin != null) query.set('yearMin', String(params.yearMin));
  if (params.yearMax != null) query.set('yearMax', String(params.yearMax));
  if (params.limit != null) query.set('limit', String(params.limit));
  return api.get(`/cars/stats/chart-points?${query.toString()}`);
}

export interface ChartDensityCell {
  priceMin: number;
  priceMax: number;
  yMin: number;
  yMax: number;
  count: number;
  dominantBodyStyle: string;
}

export interface ChartDensityResult {
  total: number;
  metric: 'mpg' | 'displacement' | 'co2';
  priceMin: number;
  priceMax: number;
  yMin: number;
  yMax: number;
  priceBins: number;
  yBins: number;
  cells: ChartDensityCell[];
}

export async function getChartDensity(params: {
  priceMin?: number;
  priceMax?: number;
  bodyStyles?: string[];
  yearMin?: number;
  yearMax?: number;
  metric?: 'mpg' | 'displacement' | 'co2';
}): Promise<ChartDensityResult> {
  const query = new URLSearchParams();
  if (params.priceMin != null) query.set('priceMin', String(params.priceMin));
  if (params.priceMax != null) query.set('priceMax', String(params.priceMax));
  if (params.bodyStyles?.length) query.set('bodyStyles', params.bodyStyles.join(','));
  if (params.yearMin != null) query.set('yearMin', String(params.yearMin));
  if (params.yearMax != null) query.set('yearMax', String(params.yearMax));
  if (params.metric) query.set('metric', params.metric);
  return api.get(`/cars/stats/chart-density?${query.toString()}`);
}
