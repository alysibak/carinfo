import { Router, type NextFunction, type Request, type Response } from 'express';
import { HttpError } from '../middleware/error-handler.js';
import { CACHE_IMMUTABLE_DATA, dataCache } from '../middleware/cache.js';
import { bestUsed, bestUsedIndex, parseBestUsedSlug } from '../services/best-used.service.js';

/**
 * Best used cars by budget: /api/best-used lists every list with its count;
 * /api/best-used/suvs-under-15000 one list. The records and estimates only
 * change on deploy.
 */
const router = Router();
const cacheData = dataCache(CACHE_IMMUTABLE_DATA);

router.get('/', cacheData, (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: bestUsedIndex() });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/:slug',
  cacheData,
  (req: Request<{ slug: string }>, res: Response, next: NextFunction) => {
    try {
      const wanted = parseBestUsedSlug(req.params.slug);
      const list = wanted && bestUsed(wanted.body, wanted.budget);
      if (!list) throw new HttpError(404, 'No such list');
      res.json({ success: true, data: list });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
