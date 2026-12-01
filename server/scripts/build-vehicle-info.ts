/**
 * What each motorcycle, truck, bus and the rest past the cars is, from open
 * sources, in data/vehicle-info.json by the model's page:
 *
 * - Wikipedia: the article on the model, found by its make and name (or a
 *   code it is filed under) and its redirects, or else a search whose title
 *   names both. From it, its first sentences, its infobox's facts (engine,
 *   power, torque, weight…) and its photo, kept only where Commons holds it,
 *   with its author and licence.
 * - NHTSA's tire grades (UTQGS): treadwear, traction and temperature for each
 *   tire line, matched to the tire pages by brand and line.
 * - EPA's certification records for motorcycles and recreational vehicles:
 *   the engine size of each model, and the years EPA certified it
 *   (lib/epa-engines.ts).
 *
 * GitHub's runners reach both (.github/workflows/vehicle-info.yml); a part
 * that fails leaves the other.
 *
 * Usage: tsx scripts/build-vehicle-info.ts
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse/sync';
import { vehiclePath, type VehicleKindSlug } from '../src/shared/vehicle-kinds.js';
import type {
  VehicleCatalogModel,
  VehicleEngineFacts,
  VehicleInfoFile,
  VehicleModelInfo,
  VehiclesFile,
  VehicleTireGrades,
} from '../src/types/vehicle.types.js';
import type { PhotoImage } from '../src/utils/car-photos.js';
import { fetchBuffer, fetchText } from './lib/fetch.js';
import {
  EPA_CERT_PAGE,
  buildCatalog,
  certLinks,
  engineRows,
  matchEngines,
  sheetRows,
  sourceOf,
  type DataLink,
  type EngineRow,
} from './lib/epa-engines.js';
import {
  fetchImages,
  fetchWikitext,
  imageName,
  infoboxes,
  namesMake,
  resolveTitles,
  searchTitles,
  wikiClient,
  type ApiGet,
} from './lib/wiki-photos.js';
import {
  VEHICLE_INFOBOXES,
  articleTitles,
  fetchExtracts,
  infoboxFacts,
  namesModel,
} from './lib/vehicle-wiki.js';
import { commonsPhotos, makerArticles } from './lib/vehicle-extras.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(scriptDir, '..', 'data');

/** The kinds with articles to find: seats and tires have none of their own. */
const WIKI_KINDS: VehicleKindSlug[] = [
  'motorcycles',
  'three-wheelers',
  'scooters',
  'off-road',
  'snowmobiles',
  'heavy-duty',
  'commercial-trucks',
  'buses',
  'motorhomes',
  'trailers',
];
/** The infoboxes each kind's articles carry: a motorcycle's is a motorcycle's, never a car's. */
const KIND_INFOBOXES: Partial<Record<VehicleKindSlug, string>> = {
  motorcycles: 'motorcycle',
  scooters: 'motorcycle',
  'three-wheelers': 'motorcycle|automobile|vehicle',
  'off-road': 'motorcycle|vehicle|automobile',
  snowmobiles: 'vehicle|motorcycle|automobile',
  'heavy-duty': 'automobile|car|truck',
  'commercial-trucks': 'truck|automobile|vehicle',
  buses: 'bus|automobile|vehicle',
  motorhomes: 'automobile|vehicle|bus|truck',
  trailers: 'automobile|vehicle|bus|truck',
};
/** Kinds that are not cars, and the words that give a car's article away on one of their pages. */
const NOT_CARS = new Set<VehicleKindSlug>([
  'motorcycles',
  'scooters',
  'three-wheelers',
  'off-road',
  'snowmobiles',
]);
const CAR_WORDS =
  /\b(?:cars?|sedan|hatchback|automobile|kei|minivan|suv|crossover|coupe|coupé|station wagon|pickup truck)\b/i;
const NOT_CAR_WORDS =
  /\b(?:motorcycles?|scooters?|mopeds?|bikes?|motorbikes?|atvs?|quads?|all-terrain|snowmobiles?|side-by-sides?|utvs?|dirt|enduro|motocross|trikes?|three-wheel)/i;

/** The kinds whose models are searched for where no title of theirs is an article. */
const SEARCH_KINDS = new Set<VehicleKindSlug>([
  'motorcycles',
  'three-wheelers',
  'scooters',
  'off-road',
  'snowmobiles',
  'heavy-duty',
  'buses',
]);
/**
 * NHTSA's Uniform Tire Quality Grading on data.transportation.gov, as CSV:
 * its two listings, by the export and the query routes, the first that
 * answers with the grades.
 */
const UTQGS_CSVS = ['rfqx-2vcg', '7wch-zrff'].flatMap((id) => [
  `https://data.transportation.gov/resource/${id}.csv?$limit=2000000`,
  `https://data.transportation.gov/api/views/${id}/rows.csv?accessType=DOWNLOAD`,
]);
const UNNAMED = '(model not named)';

const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const articleUrl = (title: string) =>
  `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

interface Wanted {
  path: string;
  kind: VehicleKindSlug;
  make: string;
  model: string;
  titles: string[];
}

export async function wikipedia(
  file: VehiclesFile,
  get: ApiGet = wikiClient(),
): Promise<Record<string, VehicleModelInfo>> {
  const wanted: Wanted[] = [];
  for (const kind of WIKI_KINDS) {
    for (const make of file.kinds[kind] ?? []) {
      for (const model of make.models) {
        if (model.name === UNNAMED) continue;
        // A bare number ("600") is no title to look up: "Honda 600" is a car's article.
        if (!/[a-z]/i.test(model.name.replace(/\([^)]*\)/g, ''))) continue;
        wanted.push({
          path: vehiclePath(kind, make.slug, model.slug),
          kind,
          make: make.name,
          model: model.name,
          titles: articleTitles(make.name, model.name, model.aka ?? []),
        });
      }
    }
  }
  console.log(`Wikipedia: ${wanted.length} models to look up`);

  // Titles of our own making, and where Wikipedia's redirects take them.
  const resolved = await resolveTitles(
    get,
    wanted.flatMap((w) => w.titles),
  );
  const found = new Map<string, { title: string; checked: boolean }>();
  let searched = 0;
  for (const w of wanted) {
    const hit = w.titles.map((t) => resolved.get(t)).find(Boolean);
    if (hit) {
      // A title made of the make and model, or a redirect editors made from it.
      found.set(w.path, { title: hit.title, checked: true });
      continue;
    }
    if (!SEARCH_KINDS.has(w.kind)) continue;
    searched++;
    const results = await searchTitles(get, `${w.make} ${w.model.replace(/\s*\([^)]*\)/g, '')}`);
    const title = results.find(
      (t) => compact(t).includes(compact(w.make.split(/\s+/)[0])) && namesModel(t, w.model),
    );
    if (title) found.set(w.path, { title, checked: false });
  }
  console.log(`  ${found.size} with an article to read (${searched} searched)`);

  const texts = await fetchWikitext(get, [...new Set([...found.values()].map((f) => f.title))]);
  const kept = new Map<string, { title: string; facts: Array<[string, string]>; image?: string }>();
  for (const w of wanted) {
    const hit = found.get(w.path);
    const text = hit && texts.get(hit.title);
    if (!hit || !text) continue;
    // Only an article of the kind's own sort: a motorcycle's page takes no car's article.
    const [params] = infoboxes(text, KIND_INFOBOXES[w.kind] ?? VEHICLE_INFOBOXES);
    if (!params) continue;
    // A search result is the model's only where its infobox or title names the make.
    if (!hit.checked && !namesMake(hit.title, params, w.make)) continue;
    const facts = infoboxFacts(params);
    const image = imageName(params.image);
    if (!facts.length && !image) continue;
    kept.set(w.path, { title: hit.title, facts, ...(image ? { image } : {}) });
  }

  const photos: Map<string, PhotoImage> = await fetchImages(
    get,
    [...kept.values()].flatMap((k) => (k.image ? [k.image] : [])),
  );
  const extracts = await fetchExtracts(
    get,
    [...kept.values()].map((k) => k.title),
  );

  const models: Record<string, VehicleModelInfo> = {};
  for (const [path, k] of kept) {
    const photo = k.image ? photos.get(k.image) : undefined;
    const extract = extracts.get(k.title);
    if (
      NOT_CARS.has(path.split('/')[1] as VehicleKindSlug) &&
      CAR_WORDS.test(extract ?? '') &&
      !NOT_CAR_WORDS.test(extract ?? '')
    ) {
      continue;
    }
    models[path] = {
      title: k.title,
      url: articleUrl(k.title),
      ...(extract ? { extract } : {}),
      facts: k.facts,
      ...(photo ? { photo } : {}),
    };
  }
  const withPhoto = Object.values(models).filter((m) => m.photo).length;
  const articles = new Set(Object.values(models).map((m) => m.title)).size;
  console.log(
    `Done: Wikipedia, ${Object.keys(models).length} models from ${articles} articles, ${withPhoto} with a photo`,
  );
  return models;
}

/** A column of NHTSA's file by the words its header uses. */
function column(headers: string[], ...patterns: RegExp[]): string | undefined {
  return headers.find((h) => patterns.some((p) => p.test(h)));
}

/**
 * NHTSA's tire grades, matched to each tire line on file: the treadwear
 * range across its sizes, and the traction and temperature grades it has.
 */
async function tireGrades(file: VehiclesFile): Promise<Record<string, VehicleTireGrades>> {
  for (const url of UTQGS_CSVS) {
    try {
      const csv = await fetchText(url, 300_000);
      const rows = parse(csv, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        relax_column_count: true,
      }) as Record<string, string>[];
      const columns = Object.keys(rows[0] ?? {});
      console.log(`UTQGS: ${url}: ${rows.length} rows; columns: ${columns.join(', ')}`);
      if (!columns.some((c) => /tread/i.test(c))) continue;
      const out = matchTireGrades(rows, file);
      console.log(`Done: NHTSA tire grades for ${Object.keys(out).length} tire lines on file`);
      return out;
    } catch (error) {
      console.log(`UTQGS: ${url} failed: ${(error as Error).message}`);
    }
  }
  throw new Error('UTQGS: no listing answered with the grades');
}

/** NHTSA's rows by tire line, matched to the tire lines on file by brand and line. */
export function matchTireGrades(
  rows: Record<string, string>[],
  file: VehiclesFile,
): Record<string, VehicleTireGrades> {
  const headers = Object.keys(rows[0] ?? {});
  const brandCol = column(headers, /brand/i, /manufacturer/i);
  const lineCol = column(headers, /tire\s*line/i, /line/i, /model/i, /tire\s*name/i);
  const treadCol = column(headers, /tread/i);
  const tractionCol = column(headers, /traction/i);
  const tempCol = column(headers, /temp/i);
  if (!brandCol || !lineCol || !treadCol) {
    throw new Error(`UTQGS: no brand, line or treadwear column among ${headers.join(', ')}`);
  }
  const lines = new Map<
    string,
    { brand: string; line: string; tread: number[]; traction: Set<string>; temp: Set<string> }
  >();
  for (const row of rows) {
    const brand = row[brandCol]?.trim();
    const line = row[lineCol]?.trim();
    if (!brand || !line) continue;
    const key = `${compact(brand)}|${compact(line)}`;
    const entry = lines.get(key) ?? {
      brand,
      line,
      tread: [],
      traction: new Set<string>(),
      temp: new Set<string>(),
    };
    lines.set(key, entry);
    const tread = Number.parseInt(row[treadCol] ?? '', 10);
    if (Number.isFinite(tread) && tread > 0) entry.tread.push(tread);
    const traction = tractionCol ? row[tractionCol]?.trim().toUpperCase() : '';
    const temp = tempCol ? row[tempCol]?.trim().toUpperCase() : '';
    if (traction && /^(?:AA|A|B|C)$/.test(traction)) entry.traction.add(traction);
    if (temp && /^(?:A|B|C)$/.test(temp)) entry.temp.add(temp);
  }

  const order = (grades: Set<string>) => ['AA', 'A', 'B', 'C'].filter((g) => grades.has(g));
  const out: Record<string, VehicleTireGrades> = {};
  for (const make of file.kinds.tires ?? []) {
    const brand = compact(make.name);
    const ofBrand = [...lines.entries()].filter(([key]) => key.startsWith(`${brand}|`));
    for (const model of make.models) {
      const ours = compact(model.name);
      if (ours.length < 3) continue;
      // The line itself, else the longest of NHTSA's names that ours begins with or that begins with ours.
      const match =
        ofBrand.find(([key]) => key.endsWith(`|${ours}`)) ??
        ofBrand
          .filter(([key]) => {
            const theirs = key.slice(brand.length + 1);
            return theirs.length >= 4 && (ours.startsWith(theirs) || theirs.startsWith(ours));
          })
          .sort((a, b) => b[0].length - a[0].length)[0];
      if (!match) continue;
      const entry = match[1];
      if (!entry.tread.length) continue;
      out[vehiclePath('tires', make.slug, model.slug)] = {
        line: `${entry.brand} ${entry.line}`,
        treadwear: [Math.min(...entry.tread), Math.max(...entry.tread)],
        traction: order(entry.traction),
        temperature: order(entry.temp),
        sizes: entry.tread.length,
      };
    }
  }
  return out;
}

/**
 * EPA's engine records for motorcycles and recreational vehicles, matched to
 * the models on file: the page's files, and those of the pages it sends to.
 */
async function epaEngines(file: VehiclesFile): Promise<{
  engines: Record<string, VehicleEngineFacts>;
  catalog: VehicleCatalogModel[];
}> {
  const { files, pages } = certLinks(await fetchText(EPA_CERT_PAGE, 120_000));
  for (const page of pages.slice(0, 8)) {
    try {
      const more = certLinks(await fetchText(page.url, 120_000), page.url);
      for (const link of more.files) {
        if (!files.some((f) => f.url === link.url)) files.push(link);
      }
    } catch (error) {
      console.log(`EPA: ${page.url} would not load: ${(error as Error).message}`);
    }
  }
  console.log(
    `EPA: ${files.length} data files\n${files.map((f: DataLink) => `  ${f.group}: ${f.text} ${f.url}`).join('\n')}`,
  );
  const rows: EngineRow[] = [];
  for (const link of files) {
    if (/\.(?:xls|zip)(?:\?|$)/i.test(link.url)) {
      console.log(`EPA: skipped ${link.url}: not a spreadsheet this reads`);
      continue;
    }
    try {
      const sheet = await sheetRows(await fetchBuffer(link.url, 300_000), link.url);
      const read = engineRows(sheet, sourceOf(link));
      // A few of EPA's model cells as written, for the report: how its lists read.
      const modelKey = Object.keys(sheet[0] ?? {}).find((k) => /models?\s*certified/i.test(k));
      if (modelKey) {
        const samples = sheet
          .map((row) => row[modelKey])
          .filter((cell) => cell && /[(,\n]/.test(cell))
          .slice(0, 6);
        for (const cell of samples) console.log(`  as written: ${JSON.stringify(cell)}`);
      }
      console.log(
        `EPA: ${link.url}: ${sheet.length} rows, ${read.length} engines; columns: ${Object.keys(sheet[0] ?? {}).join(' | ')}`,
      );
      rows.push(...read);
    } catch (error) {
      console.log(`EPA: ${link.url} failed: ${(error as Error).message}`);
    }
  }
  const engines = matchEngines(rows, file);
  console.log(
    `Done: EPA engine sizes for ${Object.keys(engines).length} models, from ${rows.length} certificates`,
  );
  // Every model EPA certified, recalled or not: those not on file join the list.
  const catalog = buildCatalog(rows, file);
  const byKind = new Map<string, number>();
  for (const model of catalog.models) byKind.set(model.kind, (byKind.get(model.kind) ?? 0) + 1);
  console.log(
    `Done: EPA catalog, ${catalog.models.length} more models (${[...byKind].map(([kind, n]) => `${kind} ${n}`).join(', ')}), ${new Set(catalog.models.map((m) => `${m.kind}|${m.makeSlug}`)).size} makes`,
  );
  return { engines: { ...catalog.engines, ...engines }, catalog: catalog.models };
}

/**
 * NHTSA's car seat ease-of-use ratings on data.transportation.gov: whether
 * they download, and with which columns, for the report; not yet matched.
 */
async function carSeatProbe(): Promise<void> {
  for (const url of [
    'https://data.transportation.gov/api/views/7p7r-tcww/rows.csv?accessType=DOWNLOAD',
    'https://data.transportation.gov/resource/7p7r-tcww.csv?$limit=50000',
  ]) {
    try {
      const csv = await fetchText(url, 120_000);
      const rows = parse(csv, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        to: 3,
      }) as Record<string, string>[];
      console.log(`Car seats: ${url}: columns ${Object.keys(rows[0] ?? {}).join(' | ')}`);
      console.log(`  first row: ${JSON.stringify(rows[0] ?? {})}`);
      return;
    } catch (error) {
      console.log(`Car seats: ${url} failed: ${(error as Error).message}`);
    }
  }
}

/** The file with EPA's models added to their makes (as the API adds them), for looking them up. */
function withCatalog(file: VehiclesFile, catalog: VehicleCatalogModel[]): VehiclesFile {
  const kinds: VehiclesFile['kinds'] = {};
  for (const [kind, makes] of Object.entries(file.kinds) as Array<
    [VehicleKindSlug, NonNullable<VehiclesFile['kinds'][VehicleKindSlug]>]
  >) {
    kinds[kind] = makes.map((make) => ({ ...make, models: [...make.models] }));
  }
  for (const entry of catalog) {
    const makes = (kinds[entry.kind] ??= []);
    let make = makes.find((m) => m.slug === entry.makeSlug);
    if (!make) {
      make = { name: entry.make, slug: entry.makeSlug, models: [] };
      makes.push(make);
    }
    if (!make.models.some((m) => m.slug === entry.slug)) {
      make.models.push({ name: entry.name, slug: entry.slug, recalls: [], years: entry.years });
    }
  }
  return { ...file, kinds };
}

async function main(): Promise<void> {
  const file = JSON.parse(readFileSync(join(DATA, 'vehicles.json'), 'utf8')) as VehiclesFile;
  const out: VehicleInfoFile = {
    builtAt: new Date().toISOString(),
    source: 'https://en.wikipedia.org',
    tireSource: 'https://data.transportation.gov/d/rfqx-2vcg',
    models: {},
    tires: {},
  };
  // Each part on its own: one source being down leaves the others'. EPA's
  // first, so the models it adds are looked up on Wikipedia with the rest.
  try {
    const epa = await epaEngines(file);
    out.engines = epa.engines;
    out.catalog = epa.catalog;
    out.engineSource = EPA_CERT_PAGE;
  } catch (error) {
    console.error('EPA engines part failed:', error);
  }
  try {
    out.models = await wikipedia(withCatalog(file, out.catalog ?? []));
  } catch (error) {
    console.error('Wikipedia part failed:', error);
  }
  // A model EPA lists is kept only where it has an article of its own: an
  // engine size alone is no page. Its engine goes with it.
  out.catalog = (out.catalog ?? []).filter(
    (entry) => out.models[vehiclePath(entry.kind, entry.makeSlug, entry.slug)],
  );
  const listed = withCatalog(file, out.catalog);
  const paths = new Set(
    Object.entries(listed.kinds).flatMap(([kind, makes]) =>
      (makes ?? []).flatMap((make) =>
        make.models.map((model) => vehiclePath(kind as VehicleKindSlug, make.slug, model.slug)),
      ),
    ),
  );
  out.engines = Object.fromEntries(
    Object.entries(out.engines ?? {}).filter(([path]) => paths.has(path)),
  );
  console.log(
    `Kept: ${out.catalog.length} of EPA's models, with an article; engines for ${Object.keys(out.engines).length} models listed`,
  );
  // Where a model has no article: its maker's, and a photo from Commons.
  try {
    out.makes = await makerArticles(listed);
  } catch (error) {
    console.error('Makers part failed:', error);
  }
  try {
    const have = new Set(
      Object.entries(out.models)
        .filter(([, info]) => info.photo)
        .map(([path]) => path),
    );
    out.photos = await commonsPhotos(listed, have);
  } catch (error) {
    console.error('Commons part failed:', error);
  }
  await carSeatProbe();
  try {
    out.tires = await tireGrades(file);
  } catch (error) {
    console.error('Tire grades part failed:', error);
  }
  if (
    !Object.keys(out.models).length &&
    !Object.keys(out.tires).length &&
    !Object.keys(out.engines ?? {}).length &&
    !Object.keys(out.makes ?? {}).length
  ) {
    throw new Error('Nothing collected: data/vehicle-info.json left as it was');
  }
  writeFileSync(join(DATA, 'vehicle-info.json'), JSON.stringify(out));
}

if (process.argv[1]?.endsWith('build-vehicle-info.ts')) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
