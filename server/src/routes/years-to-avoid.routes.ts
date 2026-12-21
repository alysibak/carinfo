import { Router, type NextFunction, type Request, type Response } from 'express';
import { HttpError } from '../middleware/error-handler.js';
import { CACHE_IMMUTABLE_DATA, dataCache } from '../middleware/cache.js';
import { modelYearsToAvoid, yearsToAvoidIndex } from '../services/years-to-avoid.service.js';

/**
 * Years to avoid: /api/years-to-avoid lists every model with a verdict and
 * the worst years on record; /api/years-to-avoid/toyota/rav4 one model's,
 * with what each year to avoid was about. The records only change on deploy.
 */
const router = Router();
const cacheData = dataCache(CACHE_IMMUTABLE_DATA);
const SLUG = /^[a-z0-9-]{1,60}$/;

router.get('/', cacheData, (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: yearsToAvoidIndex() });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/:make/:model',
  cacheData,
  (req: Request<{ make: string; model: string }>, res: Response, next: NextFunction) => {
    try {
      const { make, model } = req.params;
      const found = SLUG.test(make) && SLUG.test(model) ? modelYearsToAvoid(make, model) : null;
      if (!found) throw new HttpError(404, 'No such model');
      res.json({ success: true, data: found });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
