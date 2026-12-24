import { Router, type NextFunction, type Request, type Response } from 'express';
import { HttpError } from '../middleware/error-handler.js';
import { CACHE_IMMUTABLE_DATA, dataCache } from '../middleware/cache.js';
import { investigationFeed, latestRecalls, recallFeed } from '../services/record-feeds.service.js';
import { recallReport, recallReportYears } from '../services/recall-report.service.js';
import { noticesIn } from '../services/safety-records.service.js';
import type { RecallFeed, RecallReport } from '../types/records.types.js';

/**
 * The records as feeds: /api/records/recalls the latest recalls in Canada,
 * /api/records/recalls/latest?limit=5 the newest few alone (the home page),
 * /api/records/recalls/2026-11 a month's, /api/records/investigations NHTSA's
 * open investigations, /api/records/report/2026 a year's recall report
 * (/api/records/report the latest year's). ?lang=fr adds each notice in
 * French. The records only change on deploy.
 */
const router = Router();
const cacheData = dataCache(CACHE_IMMUTABLE_DATA);

const feedIn = (lang: unknown, feed: RecallFeed): RecallFeed => ({
  ...feed,
  recalls: noticesIn(lang, feed.recalls),
});
const reportIn = (lang: unknown, report: RecallReport): RecallReport => ({
  ...report,
  biggest: noticesIn(lang, report.biggest),
});

router.get('/recalls', cacheData, (req: Request, res: Response, next: NextFunction) => {
  try {
    const feed = recallFeed();
    res.json({ success: true, data: feed && feedIn(req.query.lang, feed) });
  } catch (error) {
    next(error);
  }
});

// Before /recalls/:month, which would take "latest" for a month.
router.get('/recalls/latest', cacheData, (req: Request, res: Response, next: NextFunction) => {
  try {
    // A handful: the full list is /recalls.
    const limit = Math.min(Number(req.query.limit) || 5, 12);
    res.json({ success: true, data: noticesIn(req.query.lang, latestRecalls(limit)) });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/recalls/:month',
  cacheData,
  (req: Request<{ month: string }>, res: Response, next: NextFunction) => {
    try {
      const feed = recallFeed(req.params.month);
      if (!feed) throw new HttpError(404, 'No recalls on file for that month');
      res.json({ success: true, data: feedIn(req.query.lang, feed) });
    } catch (error) {
      next(error);
    }
  },
);

router.get('/investigations', cacheData, (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: investigationFeed() });
  } catch (error) {
    next(error);
  }
});

router.get('/report', cacheData, (req: Request, res: Response, next: NextFunction) => {
  try {
    const [latest] = recallReportYears();
    const report = latest ? recallReport(latest) : null;
    if (!report) throw new HttpError(404, 'No recalls on file');
    res.json({ success: true, data: reportIn(req.query.lang, report) });
  } catch (error) {
    next(error);
  }
});

router.get(
  '/report/:year',
  cacheData,
  (req: Request<{ year: string }>, res: Response, next: NextFunction) => {
    try {
      const year = /^\d{4}$/.test(req.params.year) ? Number(req.params.year) : NaN;
      const report = Number.isInteger(year) ? recallReport(year) : null;
      if (!report) throw new HttpError(404, 'No recalls on file for that year');
      res.json({ success: true, data: reportIn(req.query.lang, report) });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
