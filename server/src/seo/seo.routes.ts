import { createHash } from 'crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import * as carService from '../services/car.service.js';
import type { Car } from '../types/car.types.js';
import { loadTemplate, renderShell } from './html-shell.js';
import { vehicleName, vehicleSeo, type PageSeo } from './vehicle-seo.js';
import { modelSeo, modelYearSeo } from './model-seo.js';
import { vsSeo } from './vs-seo.js';
import { makeIndexSeo, makeSeo } from './make-seo.js';
import { problemSeo, problemsIndexSeo } from './problems-seo.js';
import { modelYearsToAvoidSeo, yearsToAvoidIndexSeo } from './years-to-avoid-seo.js';
import { modelYearsToAvoid, yearsToAvoidIndex } from '../services/years-to-avoid.service.js';
import { bestUsedIndexSeo, bestUsedSeo } from './best-used-seo.js';
import { recallReportSeo } from './recall-report-seo.js';
import { recallReport, recallReportYears } from '../services/recall-report.service.js';
import {
  bestUsed,
  bestUsedIndex,
  bestUsedSlug,
  parseBestUsedSlug,
} from '../services/best-used.service.js';
import { problemAreas, problemRanking } from '../services/problems.service.js';
import { modelParam } from '../routes/problems.routes.js';
import { investigationsSeo, recallsSeo } from './records-seo.js';
import { investigationFeed, recallFeed } from '../services/record-feeds.service.js';
import * as vehicles from '../services/vehicles.service.js';
import { isRetiredVehicleKind, isVehicleKind } from '../shared/vehicle-kinds.js';
import {
  vehicleIndexSeo,
  vehicleKindSeo,
  vehicleMakeSeo,
  vehicleModelSeo,
} from './vehicles-seo.js';

/**
 * Server-rendered HTML shells for the pages people share and search engines
 * index. The SPA is unchanged: it still boots from the same index.html and
 * takes over the page. What changes is what exists *before* JavaScript runs —
 * which is all a link unfurler (Slack, iMessage, X, Facebook) ever sees, and
 * the first thing a crawler sees.
 *
 * Without the built client (development) every handler falls through.
 */
const router = Router();

/** Matches client/src/utils/compareIds.ts. */
const MAX_COMPARE = 5;

function send(req: Request, res: Response, seo: PageSeo, status = 200): void {
  const template = loadTemplate();
  if (!template) {
    res.status(status).end();
    return;
  }
  const html = renderShell(template, seo);
  const etag = `W/"${createHash('sha1').update(html).digest('base64url')}"`;

  res.status(status);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Browsers revalidate (the shell names hashed assets that change per
  // deploy); the CDN may hold it briefly and serve stale while refreshing.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.setHeader('ETag', etag);
  if (status === 200 && req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  res.send(html);
}

/** The built SPA shell, unmodified — for routes the function owns but cannot enrich. */
function sendPlainShell(res: Response): void {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.send(loadTemplate());
}

/**
 * One address per page: capitals or a trailing slash ("/makes/Toyota",
 * "/models/toyota/rav4/") lead to the page's own, with the query kept. A car
 * or a model's years to avoid asked for in capitals was answered "not found".
 */
function toOwnAddress(req: Request, res: Response, path: string): boolean {
  if (req.path === path) return false;
  const query = req.originalUrl.indexOf('?');
  res.redirect(301, query === -1 ? path : `${path}${req.originalUrl.slice(query)}`);
  return true;
}

function requireTemplate(_req: Request, _res: Response, next: NextFunction): void {
  // No built client: let the normal SPA/dev handling own the route.
  if (!loadTemplate()) return next('router');
  next();
}

router.use(requireTemplate);

router.get('/car/:id', (req, res) => {
  const car =
    carService.getCarById(req.params.id) ?? carService.getCarById(req.params.id.toLowerCase());
  if (!car) {
    // A real 404 status: the SPA fallback used to answer every unknown URL
    // with 200, which search engines treat as a low-quality "soft 404".
    send(
      req,
      res,
      {
        title: 'Vehicle not found',
        description: 'This vehicle is not in the CarInfo database.',
        canonicalPath: req.path,
        ogType: 'website',
        noindex: true,
      },
      404,
    );
    return;
  }
  if (toOwnAddress(req, res, `/car/${encodeURIComponent(car.id)}`)) return;
  send(req, res, vehicleSeo(car));
});

router.get('/models/:make/:model/:year', (req, res) => {
  const year = parseInt(req.params.year, 10);
  const overview = carService.getModelYearOverview(req.params.make, req.params.model, year);
  if (!overview) {
    send(
      req,
      res,
      {
        title: 'Model year not found',
        description: 'This model year is not in the CarInfo database.',
        canonicalPath: req.path,
        ogType: 'website',
        noindex: true,
      },
      404,
    );
    return;
  }
  if (toOwnAddress(req, res, overview.path)) return;
  send(req, res, modelYearSeo(overview));
});

/** Model pages that went when EPA's names were read better, and what took their place. */
const MOVED_MODEL_PAGES: Record<string, string> = {
  // The 1995-98 Ferraris EPA named after the make ("Ferrari 456 GT") were one
  // model, "Ferrari". Each is its own now.
  '/models/ferrari/ferrari': '/makes/ferrari',
};

router.get('/models/:make/:model', (req, res) => {
  const overview = carService.getModelOverview(req.params.make, req.params.model);
  const moved = MOVED_MODEL_PAGES[req.path.toLowerCase().replace(/\/$/, '')];
  if (!overview && moved) {
    res.redirect(301, moved);
    return;
  }
  if (!overview) {
    send(
      req,
      res,
      {
        title: 'Model not found',
        description: 'This model is not in the CarInfo database.',
        canonicalPath: req.path,
        ogType: 'website',
        noindex: true,
      },
      404,
    );
    return;
  }
  if (toOwnAddress(req, res, overview.path)) return;
  const vs = carService.getVsPages().filter((pair) => pair.modelPaths.includes(overview.path));
  send(req, res, modelSeo(overview, vs));
});

router.get('/compare', (req, res) => {
  const raw = typeof req.query.cars === 'string' ? req.query.cars : '';
  const ids = Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ).slice(0, MAX_COMPARE);
  const cars = ids.map((id) => carService.getCarById(id)).filter((c): c is Car => c != null);
  if (cars.length < 2) {
    // Nothing to describe yet — serve the untouched SPA shell. On Vercel this
    // route is rewritten to the function, so falling through would reach
    // Express's default 404 and break the page for anyone starting a compare.
    sendPlainShell(res);
    return;
  }

  const names = cars.map(vehicleName);
  const title = `Compare: ${names.join(' vs ')}`;
  send(req, res, {
    title,
    description: `Side-by-side EPA specs, fuel economy and ownership-cost estimates for ${names.join(', ')}.`,
    // The canonical is the normalized list, so reordered or duplicated links
    // consolidate rather than competing as separate pages.
    canonicalPath: `/compare?cars=${cars.map((c) => encodeURIComponent(c.id)).join(',')}`,
    ogType: 'website',
    // Compare pages are combinations of indexed vehicle pages; keep them out of
    // the index but let unfurlers use the tags above.
    noindex: true,
  });
});

router.get('/problems', (req, res) => {
  send(req, res, problemsIndexSeo(problemAreas()));
});

router.get('/problems/:area', (req, res) => {
  const body = typeof req.query.body === 'string' ? req.query.body.toLowerCase() : undefined;
  const model = modelParam(req.query.model);
  const ranking = problemRanking(req.params.area.toLowerCase(), {
    body: body && /^[a-z-]{2,20}$/.test(body) ? body : undefined,
    model,
  });
  if (!ranking) {
    send(
      req,
      res,
      {
        title: 'Problem not found',
        description: 'No such problem area on CarInfo.',
        canonicalPath: req.path,
        ogType: 'website',
        noindex: true,
      },
      404,
    );
    return;
  }
  if (toOwnAddress(req, res, `/problems/${ranking.area.slug}`)) return;
  send(req, res, problemSeo(ranking, body, model));
});

/** A records page that isn't on file: said so, and kept out of the index. */
const notFound = (path: string, description: string): PageSeo => ({
  title: 'Not found',
  description,
  canonicalPath: path,
  ogType: 'website',
  noindex: true,
});

// The latest year's report, its canonical the year's own address.
router.get('/recall-report', (req, res) => {
  const [latest] = recallReportYears();
  const report = latest ? recallReport(latest) : null;
  if (report) send(req, res, recallReportSeo(report));
  else send(req, res, notFound(req.path, 'No recalls on file.'), 404);
});

router.get('/recall-report/:year', (req, res) => {
  const year = /^\d{4}$/.test(req.params.year) ? Number(req.params.year) : NaN;
  const report = Number.isInteger(year) ? recallReport(year) : null;
  if (!report) {
    send(req, res, notFound(req.path, 'No recalls on file for that year.'), 404);
    return;
  }
  if (toOwnAddress(req, res, `/recall-report/${year}`)) return;
  send(req, res, recallReportSeo(report));
});

router.get('/best-used', (req, res) => {
  send(req, res, bestUsedIndexSeo(bestUsedIndex()));
});

router.get('/best-used/:slug', (req, res) => {
  const wanted = parseBestUsedSlug(req.params.slug.toLowerCase());
  const list = wanted && bestUsed(wanted.body, wanted.budget);
  if (!list) {
    send(req, res, notFound(req.path, 'No such list on CarInfo.'), 404);
    return;
  }
  if (toOwnAddress(req, res, `/best-used/${bestUsedSlug(list.body, list.budget)}`)) return;
  send(req, res, bestUsedSeo(list));
});

router.get('/years-to-avoid', (req, res) => {
  send(req, res, yearsToAvoidIndexSeo(yearsToAvoidIndex()));
});

router.get('/years-to-avoid/:make/:model', (req, res) => {
  const make = req.params.make.toLowerCase();
  const model = req.params.model.toLowerCase();
  const slug = /^[a-z0-9-]{1,60}$/;
  const found = slug.test(make) && slug.test(model) ? modelYearsToAvoid(make, model) : null;
  if (!found) {
    send(req, res, notFound(req.path, 'No such model on CarInfo.'), 404);
    return;
  }
  if (toOwnAddress(req, res, found.page)) return;
  send(req, res, modelYearsToAvoidSeo(found));
});

router.get('/recalls', (req, res) => {
  const feed = recallFeed();
  if (feed) send(req, res, recallsSeo(feed));
  else send(req, res, notFound(req.path, 'No recalls on file.'), 404);
});

router.get('/recalls/:month', (req, res) => {
  const feed = recallFeed(req.params.month);
  if (!feed) {
    send(req, res, notFound(req.path, 'No recalls on file for that month.'), 404);
    return;
  }
  if (toOwnAddress(req, res, `/recalls/${req.params.month}`)) return;
  send(req, res, recallsSeo(feed));
});

router.get('/investigations', (req, res) => {
  send(req, res, investigationsSeo(investigationFeed()));
});

router.get('/makes', (req, res) => {
  send(req, res, makeIndexSeo(carService.getMakeIndex()));
});

router.get('/makes/:make', (req, res) => {
  const overview = carService.getMakeOverview(req.params.make);
  if (!overview) {
    send(
      req,
      res,
      {
        title: 'Make not found',
        description: 'This make is not in the CarInfo database.',
        canonicalPath: req.path,
        ogType: 'website',
        noindex: true,
      },
      404,
    );
    return;
  }
  if (toOwnAddress(req, res, overview.path)) return;
  send(req, res, makeSeo(overview));
});

router.get('/compare/:pair', (req, res) => {
  const page = carService.getVsPage(req.params.pair);
  if (!page) {
    send(
      req,
      res,
      {
        title: 'Comparison not found',
        description: 'One of these models is not in the CarInfo database.',
        canonicalPath: req.path,
        ogType: 'website',
        noindex: true,
      },
      404,
    );
    return;
  }
  // One address per pair: "honda-cr-v-vs-toyota-rav4" leads to the match-up's own.
  if (toOwnAddress(req, res, page.path)) return;
  send(req, res, vsSeo(page));
});

/** A page past the cars that is not on file: a real 404, kept out of the index. */
function vehicleNotFound(req: Request, res: Response, what: string): void {
  send(
    req,
    res,
    {
      title: `${what} not found`,
      description: `This ${what.toLowerCase()} is not in CarInfo’s records.`,
      canonicalPath: req.path,
      ogType: 'website',
      noindex: true,
    },
    404,
  );
}

/**
 * A kind the site covered once (motorcycles, RVs and the rest): gone for good,
 * so search engines drop its pages; the app says where to look instead.
 */
function retiredKind(req: Request, res: Response): void {
  send(
    req,
    res,
    {
      title: 'No longer covered',
      description:
        'CarInfo covers cars, heavy-duty pickups and vans, child car seats and tires. The Government of Canada’s recall search covers every other kind of vehicle.',
      canonicalPath: req.path,
      ogType: 'website',
      noindex: true,
    },
    410,
  );
}

router.get('/vehicles', (req, res) => {
  const index = vehicles.getVehicleIndex();
  if (!index) {
    sendPlainShell(res);
    return;
  }
  send(req, res, vehicleIndexSeo(index));
});

// Heavy-duty pickups, car seats and tires past the cars, each at its own
// address (shared/vehicle-kinds.ts); any other first word is another page's.
router.get('/:kind', (req, res, next) => {
  if (isRetiredVehicleKind(req.params.kind)) return retiredKind(req, res);
  if (!isVehicleKind(req.params.kind)) return next();
  const page = vehicles.getVehicleKind(req.params.kind);
  if (!page) return vehicleNotFound(req, res, 'Page');
  send(req, res, vehicleKindSeo(page));
});

router.get('/:kind/:make', (req, res, next) => {
  if (isRetiredVehicleKind(req.params.kind)) return retiredKind(req, res);
  if (!isVehicleKind(req.params.kind)) return next();
  const page = vehicles.getVehicleMake(req.params.kind, req.params.make);
  if (!page) return vehicleNotFound(req, res, 'Make');
  if (toOwnAddress(req, res, page.path)) return;
  send(req, res, vehicleMakeSeo(page));
});

router.get('/:kind/:make/:model', (req, res, next) => {
  if (isRetiredVehicleKind(req.params.kind)) return retiredKind(req, res);
  if (!isVehicleKind(req.params.kind)) return next();
  const page = vehicles.getVehicleModel(req.params.kind, req.params.make, req.params.model);
  if (!page) return vehicleNotFound(req, res, 'Model');
  if (toOwnAddress(req, res, page.path)) return;
  send(req, res, vehicleModelSeo(page));
});

router.get('/:kind/:make/:model/:year', (req, res, next) => {
  if (isRetiredVehicleKind(req.params.kind)) return retiredKind(req, res);
  if (!isVehicleKind(req.params.kind)) return next();
  const page = vehicles.getVehicleModel(req.params.kind, req.params.make, req.params.model);
  const year = /^\d{4}$/.test(req.params.year) ? Number(req.params.year) : NaN;
  if (!page || !(year >= page.first && year <= page.last)) {
    return vehicleNotFound(req, res, 'Model year');
  }
  if (toOwnAddress(req, res, `${page.path}/${year}`)) return;
  send(req, res, vehicleModelSeo(page, year));
});

export default router;
