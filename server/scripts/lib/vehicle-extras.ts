/**
 * What scripts/build-vehicle-info.ts adds where a model has no article of its
 * own, so no page is left with nothing to say:
 *
 * - The maker's Wikipedia article: its first sentences, and its infobox's
 *   founding year, founders, home, parent company and website. Shown on every
 *   model page of the make, and the make's own page.
 * - A photo from Wikimedia Commons for a model with none: one search a make
 *   and kind, the file names that name the model kept, the one of its years
 *   first.
 */
import { vehiclePath, type VehicleKindSlug } from '../../src/shared/vehicle-kinds.js';
import type { VehicleMakeInfo, VehiclePhoto, VehiclesFile } from '../../src/types/vehicle.types.js';
import {
  COMMONS_API,
  fetchImages,
  fetchWikitext,
  infoboxes,
  resolveTitles,
  searchTitles,
  wikiClient,
  type ApiGet,
} from './wiki-photos.js';
import { factText, fetchExtracts } from './vehicle-wiki.js';

const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const articleUrl = (title: string) =>
  `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

/** The infoboxes a maker's article carries. */
const COMPANY_INFOBOXES =
  'company|manufacturer|automobile manufacturer|motorcycle manufacturer|brand|organization|dot-com company';

/** "{{Start date and age|1996|05}}" → "1996", before the rest of the markup goes. */
function datesAsYears(value: string): string {
  return value.replace(
    /\{\{\s*(?:start[ _]date(?:[ _]and[ _](?:age|years))?|founded|start[ _]year|year[ _]and[ _]age)\s*\|\s*(?:df=\w+\s*\|\s*)?(\d{4})[^{}]*\}\}/gi,
    '$1',
  );
}

/** The maker's website, as its infobox gives it: "{{URL|forestriverinc.com}}", "[https://x.com X]". */
export function websiteOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const m =
    /(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(\/[^\s|}\]<]*)?/i.exec(
      value.replace(/\{\{\s*(?:official[ _]url|official[ _]website)\s*\}\}/gi, ''),
    );
  if (!m) return undefined;
  return `https://${m[0].replace(/^https?:\/\//i, '').replace(/[.,;]+$/, '')}`;
}

/** A maker's infobox, as a page shows it: founded, founders, home, parent. */
export function makerFacts(params: Record<string, string>): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const add = (label: string, raw: string | undefined, max = 90) => {
    const text = raw ? factText(datesAsYears(raw), max) : undefined;
    if (text) out.push([label, text]);
  };
  add('Founded', params.founded ?? params.foundation ?? params.formation);
  add('Founders', params.founders ?? params.founder);
  const home =
    params.hq_location ??
    ([params.hq_location_city, params.hq_location_country].filter(Boolean).join(', ') ||
      params.location ||
      undefined);
  add('Headquarters', home);
  add('Parent company', params.parent);
  return out;
}

interface MakeWanted {
  slug: string;
  name: string;
  models: number;
}

/**
 * The makes worth an article: every make with a recall on file, and those of
 * EPA's with a few models; by slug, the same make across kinds once.
 */
function makesOf(file: VehiclesFile): MakeWanted[] {
  const bySlug = new Map<string, MakeWanted>();
  for (const makes of Object.values(file.kinds)) {
    for (const make of makes ?? []) {
      const entry = bySlug.get(make.slug) ?? { slug: make.slug, name: make.name, models: 0 };
      entry.models += make.models.length;
      bySlug.set(make.slug, entry);
    }
  }
  return [...bySlug.values()].filter((make) => make.name.length >= 2);
}

/**
 * Makers whose name is first another company's: Graco Inc. makes paint
 * sprayers, and its article stood on the car seats' pages. By make slug.
 */
const KNOWN_TITLES: Record<string, string> = {
  graco: 'Graco (baby products)',
};

/** Titles a maker's article may be at, most likely first. */
function makerTitles(name: string, slug?: string): string[] {
  const known = slug ? KNOWN_TITLES[slug] : undefined;
  if (known) return [known];
  const titles = [
    name,
    `${name} (company)`,
    `${name} (manufacturer)`,
    `${name} Inc.`,
    `${name} Industries`,
    `${name} Corporation`,
    `${name} Motor Company`,
    `${name} Motorcycles`,
    `${name} RV`,
  ];
  return [...new Set(titles)];
}

/** Each make's article, where one with a company's infobox is found; by make slug. */
export async function makerArticles(
  file: VehiclesFile,
  get: ApiGet = wikiClient(),
): Promise<Record<string, VehicleMakeInfo>> {
  const makes = makesOf(file);
  console.log(`Makers: ${makes.length} makes to look up`);
  const resolved = await resolveTitles(
    get,
    makes.flatMap((make) => makerTitles(make.name, make.slug)),
  );
  const candidates = new Map<string, string[]>();
  for (const make of makes) {
    const titles = makerTitles(make.name, make.slug)
      .map((title) => resolved.get(title)?.title)
      .filter((title): title is string => !!title);
    candidates.set(make.slug, [...new Set(titles)]);
  }
  // A maker with several models and no title of its own making: a search, its title naming the make.
  let searched = 0;
  for (const make of makes) {
    if (candidates.get(make.slug)?.length || make.models < 5) continue;
    searched++;
    const results = await searchTitles(get, `${make.name} manufacturer`);
    const first = compact(make.name.split(/\s+/)[0] ?? '');
    const hit = results.find((title) => first.length >= 3 && compact(title).startsWith(first));
    if (hit) candidates.set(make.slug, [hit]);
  }
  const titles = [...new Set([...candidates.values()].flat())];
  console.log(`  ${titles.length} articles to read (${searched} searched)`);
  const texts = await fetchWikitext(get, titles);

  const kept = new Map<
    string,
    { title: string; facts: Array<[string, string]>; website?: string }
  >();
  for (const make of makes) {
    for (const title of candidates.get(make.slug) ?? []) {
      const text = texts.get(title);
      if (!text || /\{\{\s*(?:disambiguation|dab|hndis|surname|given name)/i.test(text)) continue;
      const [params] = infoboxes(text, COMPANY_INFOBOXES);
      if (!params) continue;
      const website = websiteOf(params.website ?? params.homepage ?? params.url);
      kept.set(make.slug, {
        title,
        facts: makerFacts(params),
        ...(website ? { website } : {}),
      });
      break;
    }
  }
  const extracts = await fetchExtracts(
    get,
    [...kept.values()].map((k) => k.title),
  );
  const out: Record<string, VehicleMakeInfo> = {};
  for (const [slug, k] of kept) {
    const extract = extracts.get(k.title);
    if (!extract && !k.facts.length) continue;
    out[slug] = {
      title: k.title,
      url: articleUrl(k.title),
      ...(extract ? { extract } : {}),
      facts: k.facts,
      ...(k.website ? { website: k.website } : {}),
    };
  }
  console.log(`Done: Wikipedia, ${Object.keys(out).length} makers' articles`);
  return out;
}

/** What a kind's photos on Commons are named with, beside the make. */
const KIND_WORDS: Partial<Record<VehicleKindSlug, string>> = {
  motorcycles: 'motorcycle',
  scooters: 'scooter',
  'three-wheelers': '',
  'off-road': '',
  snowmobiles: 'snowmobile',
  motorhomes: '',
  trailers: '',
  buses: 'bus',
  'commercial-trucks': 'truck',
  'heavy-duty': '',
};

/** Photos, not drawings, logos or scans. */
const PHOTO_FILE = /\.(?:jpe?g|png|webp)$/i;
const NOT_THE_VEHICLE =
  /\b(?:logo|emblem|badge|manual|brochure|advert|poster|map|diagram|sign|dealer|store|factory|plant|headquarters|museum|engine|dashboard|interior|seat|gauge|speedometer)\b/i;

/** The words of a file's name, lower case: "2019 Honda CRF450R side.jpg" → ["2019", "honda", "crf450r", "side"]. */
const fileWords = (name: string) =>
  name
    .replace(/\.[a-z]+$/i, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Whether a file's name holds the model's name, word for word and in order. */
export function namesTheModel(file: string, model: string): boolean {
  const words = fileWords(file);
  const ours = model
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (!ours.length || compact(ours.join('')).length < 3 || /^\d+$/.test(ours.join('')))
    return false;
  for (let i = 0; i + ours.length <= words.length; i++) {
    if (ours.every((word, j) => words[i + j] === word)) return true;
  }
  // "CRF450R" written "CRF 450 R": the same letters and digits run together.
  return (
    compact(model.replace(/\([^)]*\)/g, '')).length >= 5 &&
    compact(words.join(' ')).includes(compact(model.replace(/\([^)]*\)/g, '')))
  );
}

/**
 * A photo from Commons for each model with none: one search a make and kind
 * (only makes with three models or more wanting one), up to 2,000 files,
 * those naming the make and the model kept; a file naming one of the model's
 * years first, then the shortest name.
 */
export async function commonsPhotos(
  file: VehiclesFile,
  have: Set<string>,
  get: ApiGet = wikiClient(undefined, undefined, COMMONS_API),
  pages = 4,
): Promise<Record<string, VehiclePhoto>> {
  const chosen = new Map<string, string>();
  let searches = 0;
  for (const [kind, makes] of Object.entries(file.kinds) as Array<
    [VehicleKindSlug, VehiclesFile['kinds'][VehicleKindSlug]]
  >) {
    if (!(kind in KIND_WORDS)) continue;
    for (const make of makes ?? []) {
      const wanting = make.models.filter(
        (model) =>
          !have.has(vehiclePath(kind, make.slug, model.slug)) && compact(model.name).length >= 3,
      );
      if (wanting.length < 3) continue;
      const makeKey = compact(make.name);
      const files: string[] = [];
      for (let page = 0; page < pages; page++) {
        searches++;
        const body = await get({
          action: 'query',
          list: 'search',
          srsearch: `"${make.name}" ${KIND_WORDS[kind] ?? ''}`.trim(),
          srnamespace: '6',
          srlimit: '500',
          sroffset: String(page * 500),
          srprop: '',
          srinfo: '',
        });
        const results = body.query?.search ?? [];
        for (const { title } of results) {
          const name = title.replace(/^File:/, '');
          if (!PHOTO_FILE.test(name) || NOT_THE_VEHICLE.test(name)) continue;
          if (!compact(name).includes(makeKey)) continue;
          files.push(name);
        }
        if (results.length < 500 || !body.continue) break;
      }
      for (const model of wanting) {
        const years = (() => {
          const all = [...model.recalls.flatMap((r) => r.years), ...(model.years ?? [])];
          return all.length ? [Math.min(...all), Math.max(...all)] : null;
        })();
        const named = files.filter((f) => namesTheModel(f, model.name));
        if (!named.length) continue;
        const ofItsYears = (f: string) => {
          const year = /\b(19[5-9]\d|20[0-4]\d)\b/.exec(f)?.[1];
          return years && year ? Number(year) >= years[0] && Number(year) <= years[1] : false;
        };
        const best = [...named].sort(
          (a, b) => Number(ofItsYears(b)) - Number(ofItsYears(a)) || a.length - b.length,
        )[0];
        chosen.set(vehiclePath(kind, make.slug, model.slug), best);
      }
    }
  }
  console.log(`Commons: ${searches} searches, a file for ${chosen.size} models`);
  const images = await fetchImages(get, [...chosen.values()], 'local');
  const out: Record<string, VehiclePhoto> = {};
  for (const [path, name] of chosen) {
    const image = images.get(name);
    if (image) out[path] = image;
  }
  console.log(`Done: Commons, a photo for ${Object.keys(out).length} more models`);
  return out;
}
