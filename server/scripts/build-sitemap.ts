/**
 * Write sitemap.xml (an index), its chunk files, and robots.txt into the built
 * client, so the static host serves them from the site root.
 *
 * Runs after `vite build`. Needs an absolute origin (SITE_URL, APP_ORIGIN, or
 * Vercel's production URL): the sitemap protocol requires absolute URLs, and a
 * sitemap full of localhost links would be worse than none. Without one, it
 * still writes a robots.txt that disallows the private areas, and skips the
 * sitemap with a warning.
 *
 * Usage: npm run build:sitemap
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import {
  getAllCars,
  getModelPages,
  getModelYearPages,
  getStatistics,
  getVsPages,
  getMakeIndex,
} from '../src/services/car.service.js';
import {
  URLS_PER_SITEMAP,
  chunk,
  renderRobots,
  renderSitemapIndex,
  renderUrlset,
  type SitemapEntry,
} from '../src/seo/sitemap.js';
import { siteUrl } from '../src/seo/site.js';
import { absolutizeShareImage } from '../src/seo/html-shell.js';
import { COLLECTIONS } from '../src/shared/collections.js';
import { vehicleSitemapPages } from '../src/services/vehicles.service.js';
import { PROBLEM_AREAS } from '../src/shared/problem-areas.js';
import { recallMonths } from '../src/services/record-feeds.service.js';
import { yearsToAvoidIndex } from '../src/services/years-to-avoid.service.js';
import { bestUsedIndex, bestUsedSlug } from '../src/services/best-used.service.js';
import { recallReportYears } from '../src/services/recall-report.service.js';
import { allCanadianRecalls, recordDates } from '../src/services/safety-records.service.js';

const here = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(here, '..', '..', 'client', 'dist');
const CHUNK_DIR = join(DIST, 'sitemaps');

const origin = siteUrl();
writeFileSync(join(DIST, 'robots.txt'), renderRobots(origin));

// The static pages (landing, search, …) are served straight from this file,
// so their share image needs its absolute URL written in at build time.
const indexPath = join(DIST, 'index.html');
writeFileSync(indexPath, absolutizeShareImage(readFileSync(indexPath, 'utf8'), origin));

if (!origin) {
  console.warn(
    '[sitemap] No SITE_URL / APP_ORIGIN / VERCEL_PROJECT_PRODUCTION_URL — wrote robots.txt only.',
  );
  process.exit(0);
}

const { lastUpdated } = getStatistics();
/** A month's recalls page changes while recalls for it still come in: the last few months. */
const RECENT_MONTH = new Date(Date.now() - 92 * 86_400_000).toISOString().slice(0, 7);
/** When the records pages last changed: their newest recall, the day the records were fetched. */
const records = recordDates();
const newestRecallOf = new Map<string, string>();
for (const recall of allCanadianRecalls()) {
  // Newest first: a month's first is its newest.
  const month = recall.date.slice(0, 7);
  if (!newestRecallOf.has(month)) newestRecallOf.set(month, recall.date);
}
const newestRecall = allCanadianRecalls()[0]?.date;
const when = (date?: string): Partial<SitemapEntry> => (date ? { lastmod: date } : {});

const pages: SitemapEntry[] = [
  { path: '/', changefreq: 'weekly', priority: 1.0 },
  { path: '/home', changefreq: 'weekly', priority: 0.9 },
  { path: '/browse', changefreq: 'weekly', priority: 0.8 },
  { path: '/problems', changefreq: 'weekly', priority: 0.7, ...when(records.complaints) },
  ...PROBLEM_AREAS.map((area): SitemapEntry => ({
    path: `/problems/${area.slug}`,
    changefreq: 'weekly',
    priority: 0.6,
    ...when(records.complaints),
  })),
  // The records as feeds: the latest recalls, every month's, the open investigations.
  { path: '/recalls', changefreq: 'weekly', priority: 0.7, ...when(newestRecall) },
  ...recallMonths().map(({ month }): SitemapEntry => ({
    path: `/recalls/${month}`,
    changefreq: month >= RECENT_MONTH ? 'weekly' : 'yearly',
    priority: month >= RECENT_MONTH ? 0.6 : 0.3,
    ...when(newestRecallOf.get(month)),
  })),
  { path: '/investigations', changefreq: 'weekly', priority: 0.6, ...when(records.investigations) },
  // A year of recalls each: the year going weekly, the years before yearly.
  ...recallReportYears().map((year, i): SitemapEntry => ({
    path: `/recall-report/${year}`,
    changefreq: i === 0 ? 'weekly' : 'yearly',
    priority: i === 0 ? 0.7 : 0.4,
    ...(i === 0 ? when(newestRecall) : {}),
  })),
  // The budget lists that hold models, and the index of them.
  { path: '/best-used', changefreq: 'monthly', priority: 0.7, ...when(records.complaints) },
  ...(() => {
    const index = bestUsedIndex();
    return index.bodies.flatMap((body) =>
      index.budgets
        .filter((budget) => index.counts[bestUsedSlug(body, budget)] > 0)
        .map((budget): SitemapEntry => ({
          path: `/best-used/${bestUsedSlug(body, budget)}`,
          changefreq: 'monthly',
          priority: 0.6,
          ...when(records.complaints),
        })),
    );
  })(),
  // Each model's years to avoid, and the index of them.
  { path: '/years-to-avoid', changefreq: 'weekly', priority: 0.7, ...when(records.complaints) },
  ...yearsToAvoidIndex().models.map((model): SitemapEntry => ({
    path: model.page,
    changefreq: 'monthly',
    priority: model.avoid.length ? 0.6 : 0.4,
    ...when(records.complaints),
  })),
  { path: '/value-matrix', changefreq: 'monthly', priority: 0.6 },
  { path: '/vin', changefreq: 'yearly', priority: 0.5 },
  { path: '/rental-check', changefreq: 'yearly', priority: 0.5 },
  { path: '/check-ad', changefreq: 'yearly', priority: 0.5 },
  { path: '/car-seat-check', changefreq: 'yearly', priority: 0.5 },
  { path: '/install', changefreq: 'yearly', priority: 0.4 },
  { path: '/methodology', changefreq: 'monthly', priority: 0.5 },
  { path: '/privacy', changefreq: 'yearly', priority: 0.2 },
  { path: '/terms', changefreq: 'yearly', priority: 0.2 },
  ...Object.keys(COLLECTIONS).map((id): SitemapEntry => ({
    path: `/collection/${id}`,
    changefreq: 'monthly',
    priority: 0.7,
  })),
  // Every make, and each make's models.
  { path: '/makes', changefreq: 'monthly', priority: 0.7 },
  ...getMakeIndex().map((make): SitemapEntry => ({
    path: make.path,
    lastmod: lastUpdated,
    changefreq: 'monthly',
    priority: make.onSale > 0 ? 0.7 : 0.5,
  })),
  // The popular match-ups head to head: "rav4 vs cr-v" is how people search.
  ...getVsPages().map((page): SitemapEntry => ({
    path: page.path,
    lastmod: lastUpdated,
    changefreq: 'monthly',
    priority: 0.7,
  })),
];

// Newest model years first: when a crawler stops early, it has the pages
// shoppers most want.
const vehicles: SitemapEntry[] = [...getAllCars()]
  .sort((a, b) => b.year - a.year || a.id.localeCompare(b.id))
  .map((car) => ({
    path: `/car/${encodeURIComponent(car.id)}`,
    lastmod: lastUpdated,
    changefreq: 'monthly',
    priority: car.year >= new Date().getFullYear() - 3 ? 0.7 : 0.5,
  }));

// Every year of a model on one page: the pages shoppers search for by name.
const models: SitemapEntry[] = getModelPages().map((page) => ({
  path: page.path,
  lastmod: lastUpdated,
  changefreq: 'monthly',
  priority: page.last >= new Date().getFullYear() - 1 ? 0.8 : 0.6,
}));

// Model-year pages for families with several configurations that year (not
// one-config near-duplicates of a car dossier).
const modelYears: SitemapEntry[] = getModelYearPages().map((page) => ({
  path: page.path,
  lastmod: lastUpdated,
  changefreq: 'monthly',
  priority: page.year >= new Date().getFullYear() - 3 ? 0.7 : 0.5,
}));

// Motorcycles, motorhomes, trailers and the rest past the cars: their kinds,
// makes and models, those with a recall in the last few years first.
const recent = `${new Date().getFullYear() - 3}`;
const otherVehicles: SitemapEntry[] = vehicleSitemapPages()
  .sort((a, b) => a.level - b.level || (b.latest ?? '').localeCompare(a.latest ?? ''))
  .map((page) => ({
    path: page.path,
    ...(page.latest ? { lastmod: page.latest } : {}),
    changefreq: page.level < 3 ? 'weekly' : 'monthly',
    priority: page.level < 2 ? 0.7 : (page.latest ?? '') >= recent ? 0.6 : 0.4,
  }));

rmSync(CHUNK_DIR, { recursive: true, force: true });
mkdirSync(CHUNK_DIR, { recursive: true });

const files: string[] = [];
writeFileSync(join(CHUNK_DIR, 'pages.xml'), renderUrlset(origin, pages));
files.push('sitemaps/pages.xml');
writeFileSync(join(CHUNK_DIR, 'models.xml'), renderUrlset(origin, models));
files.push('sitemaps/models.xml');
writeFileSync(join(CHUNK_DIR, 'model-years.xml'), renderUrlset(origin, modelYears));
files.push('sitemaps/model-years.xml');

chunk(otherVehicles, URLS_PER_SITEMAP).forEach((entries, i) => {
  const name = `other-vehicles-${i + 1}.xml`;
  writeFileSync(join(CHUNK_DIR, name), renderUrlset(origin, entries));
  files.push(`sitemaps/${name}`);
});

chunk(vehicles, URLS_PER_SITEMAP).forEach((entries, i) => {
  const name = `vehicles-${i + 1}.xml`;
  writeFileSync(join(CHUNK_DIR, name), renderUrlset(origin, entries));
  files.push(`sitemaps/${name}`);
});

writeFileSync(join(DIST, 'sitemap.xml'), renderSitemapIndex(origin, files, lastUpdated));
console.log(
  `[sitemap] ${pages.length} pages + ${models.length.toLocaleString()} models + ${vehicles.length.toLocaleString()} vehicles + ${otherVehicles.length.toLocaleString()} other-vehicle pages in ${files.length} files for ${origin}`,
);
