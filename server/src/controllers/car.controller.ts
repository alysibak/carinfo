import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../middleware/error-handler.js';
import * as carService from '../services/car.service.js';
import { vehicleSuggestions } from '../services/vehicles.service.js';
import * as dashboardService from '../services/dashboard.service.js';
import * as collectionsService from '../services/collections.service.js';
import { noticesIn } from '../services/safety-records.service.js';
import { parseRegionId } from '../config/regional-assumptions.js';
import { plausibleAnnualKm } from '../config/regions.js';
import {
  normalizeSearchQuery,
  parseSearchQueryString,
  searchText,
} from '../utils/search-validation.js';

/** Compare is bounded because each id costs a full dashboard computation. */
const MAX_COMPARE_IDS = 5;

/**
 * Get all makes
 */
export function getMakes(_req: Request, res: Response, next: NextFunction) {
  try {
    const makes = carService.getAllMakes();
    res.json({ success: true, data: makes });
  } catch (error) {
    next(error);
  }
}

/**
 * Get models by make
 */
export function getModelsByMake(req: Request<{ make: string }>, res: Response, next: NextFunction) {
  try {
    const { make } = req.params;
    const models = carService.getModelsByMake(make);
    res.json({ success: true, data: models });
  } catch (error) {
    next(error);
  }
}

/**
 * Search cars with filters
 */
export function searchCars(req: Request, res: Response, next: NextFunction) {
  try {
    const query = normalizeSearchQuery(req.body);
    const results = carService.searchCars(query);
    res.json({ success: true, data: results });
  } catch (error) {
    next(error);
  }
}

/**
 * GET mirror of searchCars. Same engine, filters read from the query string,
 * so the response is CDN-cacheable and the search is a shareable URL.
 */
export function searchCarsViaQuery(req: Request, res: Response, next: NextFunction) {
  try {
    const query = parseSearchQueryString(req.query as Record<string, unknown>);
    const results = carService.searchCars(query);
    res.json({ success: true, data: results });
  } catch (error) {
    next(error);
  }
}

/**
 * Autocomplete suggestions for the search bar
 */
export function getSearchSuggestions(req: Request, res: Response, next: NextFunction) {
  try {
    const q = searchText(req.query.q) ?? '';
    const limitRaw = req.query.limit != null ? Number(req.query.limit) : 8;
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 20) : 8;
    const suggestions = carService.getSearchSuggestions(q, limit);
    // A heavy-duty pickup, a car seat or a tire the query names, after the first two
    // car suggestions: its page, past the cars.
    const others = vehicleSuggestions(q, 2);
    const at = Math.min(2, suggestions.length);
    res.json({
      success: true,
      data: [...suggestions.slice(0, at), ...others, ...suggestions.slice(at)],
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Debug pipeline dump: raw cars.json, after enrichment, after normalization.
 */
export function getCarRawDebug(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const pipeline = carService.getCarPipelineDebug(id);
    if (!pipeline) throw new HttpError(404, 'Car not found');
    res.json({ success: true, data: pipeline });
  } catch (error) {
    next(error);
  }
}

/**
 * Get car by ID
 */
export function getCarById(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const car = carService.getCarById(id);

    if (!car) throw new HttpError(404, 'Car not found');

    res.json({ success: true, data: car });
  } catch (error) {
    next(error);
  }
}

/**
 * A make's model lines, for the filter's model picker: /api/cars/makes/Honda/lines
 */
export function getModelLinesByMake(
  req: Request<{ make: string }>,
  res: Response,
  next: NextFunction,
) {
  try {
    res.json({ success: true, data: carService.getModelLinesByMake(req.params.make) });
  } catch (error) {
    next(error);
  }
}

/**
 * Rivals to compare in one tap: /api/cars/matchups
 */
export function getMatchups(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: carService.getMatchups() });
  } catch (error) {
    next(error);
  }
}

/** Every make with model pages, A to Z: /api/cars/make-index */
export function getMakeIndex(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: carService.getMakeIndex() });
  } catch (error) {
    next(error);
  }
}

/** A make's models, on sale first: /api/cars/makes/toyota/overview */
export function getMakeOverview(req: Request<{ make: string }>, res: Response, next: NextFunction) {
  try {
    const overview = carService.getMakeOverview(req.params.make);
    if (!overview) throw new HttpError(404, 'That make is not on file');
    res.json({ success: true, data: overview });
  } catch (error) {
    next(error);
  }
}

/**
 * Two models side by side: /api/cars/vs/toyota-rav4-vs-honda-cr-v
 */
export function getVsPage(req: Request<{ pair: string }>, res: Response, next: NextFunction) {
  try {
    const page = carService.getVsPage(req.params.pair);
    if (!page) throw new HttpError(404, 'Those two models are not on file');
    res.json({ success: true, data: page });
  } catch (error) {
    next(error);
  }
}

/**
 * Canada's best sellers with their newest year on file: /api/cars/popular
 */
export function getBestSellers(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: carService.getBestSellers() });
  } catch (error) {
    next(error);
  }
}

/**
 * A model across every year on file: /api/cars/models/toyota/camry
 */
export function getModelOverview(
  req: Request<{ make: string; model: string }>,
  res: Response,
  next: NextFunction,
) {
  try {
    const overview = carService.getModelOverview(req.params.make, req.params.model);
    if (!overview) throw new HttpError(404, 'Model not found');
    res.json({ success: true, data: overview });
  } catch (error) {
    next(error);
  }
}

/**
 * One model year with several configurations: /api/cars/models/honda/civic/2024
 */
export function getModelYearOverview(
  req: Request<{ make: string; model: string; year: string }>,
  res: Response,
  next: NextFunction,
) {
  try {
    const year = parseInt(req.params.year, 10);
    const overview = carService.getModelYearOverview(req.params.make, req.params.model, year);
    if (!overview) throw new HttpError(404, 'Model year not found');
    res.json({ success: true, data: overview });
  } catch (error) {
    next(error);
  }
}

/**
 * Compare multiple cars
 */
export function compareCars(req: Request, res: Response, next: NextFunction) {
  try {
    // No JSON body leaves req.body undefined (Express 5): a 400, not a crash.
    const ids: unknown = req.body?.ids;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw new HttpError(400, 'Invalid car IDs');
    }
    if (ids.length > MAX_COMPARE_IDS) {
      throw new HttpError(400, `Maximum ${MAX_COMPARE_IDS} cars can be compared`);
    }

    const { cars, notFound } = carService.getCarsByIds(ids);
    res.json({ success: true, data: cars, notFound });
  } catch (error) {
    next(error);
  }
}

/**
 * Get car dashboard with analytics and provenance
 */
export function getCarDashboard(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const region = parseRegionId(req.query.region);
    // The visitor's own yearly distance, when they set one; else the region's.
    const km = Number(req.query.km);
    const dashboard = dashboardService.getCarDashboard(
      id,
      region,
      plausibleAnnualKm(km) ? Math.round(km) : undefined,
    );

    if (!dashboard) throw new HttpError(404, 'Car not found');

    const { recalls } = dashboard;
    res.json({
      success: true,
      data: recalls ? { ...dashboard, recalls: noticesIn(req.query.lang, recalls) } : dashboard,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get similar / cross-shopped vehicles for a car
 */
export function getSimilarCars(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const limitRaw = req.query.limit != null ? Number(req.query.limit) : 6;
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 12) : 6;
    const cars = dashboardService.getSimilarCars(id, limit);
    res.json({ success: true, data: cars });
  } catch (error) {
    next(error);
  }
}

/**
 * A car's model-year recalls and complaints in brief, for the garage.
 */
export function getCarRecords(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const records = dashboardService.getCarRecords(req.params.id);
    if (!records) throw new HttpError(404, 'Car not found');
    res.json({ success: true, data: records });
  } catch (error) {
    next(error);
  }
}

/**
 * Same make/model/year EPA configurations (trims, transmissions).
 */
export function getSiblingConfigs(req: Request<{ id: string }>, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const limitRaw = req.query.limit != null ? Number(req.query.limit) : 24;
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 48) : 24;
    const cars = dashboardService.getSiblingConfigs(id, limit);
    res.json({ success: true, data: cars });
  } catch (error) {
    next(error);
  }
}

/**
 * Get database statistics
 */
export function getStatistics(_req: Request, res: Response, next: NextFunction) {
  try {
    const stats = carService.getStatistics();
    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
}

/**
 * The first picks of every curated shortlist, for the home page's previews.
 */
export function getCollectionPreviews(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: collectionsService.getCollectionPreviews() });
  } catch (error) {
    next(error);
  }
}
