import { Router, type NextFunction, type Request, type Response } from 'express';
import { HttpError } from '../middleware/error-handler.js';
import { CACHE_IMMUTABLE_DATA, dataCache } from '../middleware/cache.js';
import { problemAreas, problemRanking } from '../services/problems.service.js';

/**
 * Search by problem: /api/problems lists the problem areas with their counts;
 * /api/problems/transmission?body=suv&from=2015 the model years owners
 * complained of most about it. The records only change on deploy.
 */
const router = Router();
const cacheData = dataCache(CACHE_IMMUTABLE_DATA);

/** A model's page, as the ranking takes it: "toyota/rav4". */
export const modelParam = (value: unknown): string | undefined =>
  typeof value === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(value) ? value : undefined;

const yearParam = (value: unknown): number | undefined => {
  const year = Number(value);
  return Number.isInteger(year) && year >= 1950 && year <= 2100 ? year : undefined;
};

router.get('/', cacheData, (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: problemAreas() });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/:area',
  cacheData,
  (req: Request<{ area: string }>, res: Response, next: NextFunction) => {
    try {
      const body = typeof req.query.body === 'string' ? req.query.body.toLowerCase() : undefined;
      const ranking = problemRanking(req.params.area, {
        body: body && /^[a-z-]{2,20}$/.test(body) ? body : undefined,
        from: yearParam(req.query.from),
        to: yearParam(req.query.to),
        limit: Number(req.query.limit) || undefined,
        model: modelParam(req.query.model),
      });
      if (!ranking) throw new HttpError(404, 'No such problem area');
      res.json({ success: true, data: ranking });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
