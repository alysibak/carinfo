import { Router, type NextFunction, type Request, type Response } from 'express';
import { CACHE_IMMUTABLE_DATA, dataCache } from '../middleware/cache.js';
import { latestRecalls } from '../services/record-feeds.service.js';
import { recordDates } from '../services/safety-records.service.js';
import { recallsRss } from '../seo/recalls-feed.js';
import { siteUrl } from '../seo/site.js';

/** Feeds a reader follows: /recalls.xml, the latest recalls in Canada. */
const router = Router();

router.get(
  '/recalls.xml',
  dataCache(CACHE_IMMUTABLE_DATA),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      // Feed readers need absolute links: the site's own address, else this request's.
      const origin = siteUrl() ?? `${req.protocol}://${req.get('host')}`;
      res
        .type('application/rss+xml; charset=utf-8')
        .send(recallsRss(latestRecalls(30, 6), origin, recordDates().recalls));
    } catch (error) {
      next(error);
    }
  },
);

export default router;
