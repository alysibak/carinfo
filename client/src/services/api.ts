import type {
  BestSellers,
  Matchup,
  VsPage,
  MakeIndexEntry,
  MakeOverview,
  CarRecordsSummary,
  CarSpecs,
  ModelLineSummary,
} from '../types/car.types';
import { isHttpError, withNotices, type RequestOptions } from './http';

import type {
  VehicleIndex,
  VehicleKindPage,
  VehicleMakePage,
  VehicleModelPage,
  VehicleSearchResult,
} from '../types/vehicle.types';

import { carPath, client as api } from './apiCore';

/*
 * The calls the first page load makes live in services/apiCore.ts; the rest
 * here, which loads with the pages. Pages import every call from here.
 */
export {
  getCarDashboard,
  getMakes,
  getModelOverview,
  getModelYearOverview,
  getModelsByMake,
  recordSiteVisit,
  savedCarUrls,
  searchCars,
  type SiteVisitStats,
} from './apiCore';

/**
 * A make's model lines with pages, the newest first, for the filter's model picker.
 */
export async function getModelLines(make: string): Promise<ModelLineSummary[]> {
  return api.get(`/cars/makes/${encodeURIComponent(make)}/lines`);
}

/**
 * Canada's best sellers, each with its model's newest year on file.
 */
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

/** Heavy-duty pickups and vans, car seats and tires: the kinds past the cars, with their counts. */
export async function getVehicleIndex(): Promise<VehicleIndex> {
  return api.get(withNotices('/vehicles'));
}

/** A kind's makes: "heavy-duty". */
export async function getVehicleKind(kind: string): Promise<VehicleKindPage> {
  return api.get(withNotices(`/vehicles/${encodeURIComponent(kind)}`));
}

/** A make's models of a kind: "heavy-duty", "ford". */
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
    withNotices(
      `/vehicles/${encodeURIComponent(kind)}/${encodeURIComponent(make)}/${encodeURIComponent(model)}`,
    ),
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

export interface SearchSuggestion {
  id: string;
  /** A name, or words to translate: utils/suggestionText.ts says both lines. */
  label: string;
  sublabel?: string;
  /** What fills their {…}. */
  vars?: Record<string, string | number>;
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

/**
 * Get car by ID
 */
export async function getCarById(id: string): Promise<CarSpecs> {
  return api.get(carPath(id));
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
  /** Where no car here is it: its page among the heavy-duty pickups and vans. */
  other?: VehicleSearchResult;
}

/** Decode a VIN against NHTSA's free vPIC database. */
export async function decodeVin(vin: string, year?: number): Promise<VinDecodeResult> {
  const q = year ? `?year=${year}` : '';
  return api.get(`/vin/${encodeURIComponent(vin.trim())}${q}`);
}
