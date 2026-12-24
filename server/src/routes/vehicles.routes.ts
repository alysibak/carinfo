import { Router, type NextFunction, type Request, type Response } from 'express';
import { HttpError } from '../middleware/error-handler.js';
import { CACHE_IMMUTABLE_DATA, dataCache } from '../middleware/cache.js';
import { searchLimiter } from '../middleware/security.js';
import { noticesIn } from '../services/safety-records.service.js';
import * as vehicles from '../services/vehicles.service.js';
import type { VehicleRecentRecall } from '../types/vehicle.types.js';

/**
 * Heavy-duty pickups and vans, child car seats and tires, past the cars EPA
 * rates: /api/vehicles, /api/vehicles/heavy-duty, /api/vehicles/heavy-duty/ford
 * and /api/vehicles/heavy-duty/ford/f-250; ?lang=fr adds each recall's notice
 * in French. The records only change on deploy, so they are cached like the
 * cars'.
 */
const router = Router();
const cacheData = dataCache(CACHE_IMMUTABLE_DATA);

/** A handler that answers with what `find` finds for the route's parameters, or a 404. */
function answer<T, P = Record<string, never>>(
  find: (req: Request<P>) => T | null,
  missing: string,
) {
  return (req: Request<P>, res: Response, next: NextFunction) => {
    try {
      const data = find(req);
      if (!data) throw new HttpError(404, missing);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };
}

/** A page with its newest recalls' notices in the language asked for. */
function newestIn<T extends { latest?: VehicleRecentRecall[] }>(
  lang: unknown,
  page: T | null,
): T | null {
  return page?.latest ? { ...page, latest: noticesIn(lang, page.latest) } : page;
}

router.get(
  '/',
  cacheData,
  answer(
    (req) => newestIn(req.query.lang, vehicles.getVehicleIndex()),
    'No other vehicles on file',
  ),
);

router.get('/search', searchLimiter(), cacheData, (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
    const kind = typeof req.query.kind === 'string' ? req.query.kind : undefined;
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 30);
    res.json({ success: true, data: vehicles.searchVehicles(q, limit, kind) });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/:kind',
  cacheData,
  answer(
    (req: Request<{ kind: string }>) =>
      newestIn(req.query.lang, vehicles.getVehicleKind(req.params.kind)),
    'That kind of vehicle is not on file',
  ),
);

router.get(
  '/:kind/:make',
  cacheData,
  answer(
    (req: Request<{ kind: string; make: string }>) =>
      vehicles.getVehicleMake(req.params.kind, req.params.make),
    'That make is not on file',
  ),
);

router.get(
  '/:kind/:make/:model',
  cacheData,
  answer((req: Request<{ kind: string; make: string; model: string }>) => {
    const { kind, make, model } = req.params;
    const page = vehicles.getVehicleModel(kind, make, model);
    return page && { ...page, recalls: noticesIn(req.query.lang, page.recalls) };
  }, 'That model is not on file'),
);

export default router;
