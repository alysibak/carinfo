/**
 * Reading Wikipedia's articles on motorcycles, trucks, buses and the rest
 * for scripts/build-vehicle-info.ts: which article a model is, and its
 * infobox's facts (engine, power, weight…) as a page writes them.
 */
import { stripNotes, wikiPlain, type ApiGet } from './wiki-photos.js';

/** The infoboxes a vehicle's article may carry. */
export const VEHICLE_INFOBOXES = 'motorcycle|automobile|car|bus|truck|vehicle|tractor';

/** Units as {{convert}} names them, as a page writes them. */
const UNITS: Record<string, string> = {
  cc: 'cc',
  cuin: 'cu in',
  l: 'L',
  hp: 'hp',
  bhp: 'hp',
  kw: 'kW',
  ps: 'PS',
  lbft: 'lb·ft',
  'lb.ft': 'lb·ft',
  'lb-ft': 'lb·ft',
  nm: 'N·m',
  'n.m': 'N·m',
  'n·m': 'N·m',
  kg: 'kg',
  lb: 'lb',
  t: 't',
  mm: 'mm',
  cm: 'cm',
  m: 'm',
  in: 'in',
  ft: 'ft',
  impgal: 'imp gal',
  usgal: 'US gal',
  kph: 'km/h',
  'km/h': 'km/h',
  mph: 'mph',
  'l/100km': 'L/100 km',
  mpgus: 'mpg (US)',
  mpgimp: 'mpg (imp)',
};

/** "{{convert|1690|cc|cuin|abbr=on}}" → "1690 cc"; "{{cvt|90|to|100|hp}}" → "90–100 hp". */
function convert(inner: string): string {
  const positional = inner
    .split('|')
    .slice(1)
    .map((part) => part.trim())
    .filter((part) => part && !part.includes('='));
  const [value, second, third, fourth] = positional;
  if (!value) return '';
  const range = second && /^(?:to|-|–|and|x|by)$/i.test(second);
  const unit = (range ? fourth : second) ?? '';
  const label = UNITS[unit.toLowerCase()] ?? unit;
  const shown = range ? `${value}–${third}` : value;
  return `${shown} ${label}`.trim();
}

/** Lists and unit templates read as text, before the rest of the markup goes. */
export function readableTemplates(value: string): string {
  return stripNotes(value)
    .replace(/\{\{\s*(?:convert|cvt)\s*\|([^{}]*)\}\}/gi, (_, inner: string) =>
      convert(`x|${inner}`),
    )
    .replace(
      /\{\{\s*(?:ubl|unbulleted list|plainlist|plain list|flatlist|hlist)\s*\|([^{}]*)\}\}/gi,
      (_, inner: string) =>
        inner
          .split(/\||\n\s*\*/)
          .map((item) => item.trim())
          .filter((item) => item && !/^\w+\s*=/.test(item))
          .join(', '),
    )
    .replace(/\{\{\s*(?:plainlist|flatlist)\s*\}\}/gi, '')
    .replace(/\n\s*\*\s*/g, ', ')
    .replace(/^\s*\*\s*/, '');
}

/** An infobox value as a page shows it: one line, its markup gone, not too long. */
export function factText(value: string | undefined, max = 140): string | undefined {
  if (!value) return undefined;
  const text = wikiPlain(readableTemplates(value))
    .replace(/\s*,\s*,/g, ',')
    .replace(/^[,;\s]+|[,;\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || /^(?:n\/?a|none|unknown|-|–)$/i.test(text)) return undefined;
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`;
}

/** The infobox facts a page shows, in order, by the parameters that may give each. */
const FACTS: Array<{ label: string; keys: string[] }> = [
  { label: 'Class', keys: ['class', 'vehicle_class'] },
  { label: 'Production', keys: ['production', 'model_years'] },
  { label: 'Built in', keys: ['assembly'] },
  { label: 'Engine', keys: ['engine'] },
  { label: 'Power', keys: ['power'] },
  { label: 'Torque', keys: ['torque'] },
  { label: 'Top speed', keys: ['top_speed'] },
  { label: 'Transmission', keys: ['transmission'] },
  { label: 'Fuel use', keys: ['fuel_consumption', 'fuel_economy'] },
  { label: 'Fuel capacity', keys: ['fuel_capacity'] },
  { label: 'Weight', keys: ['wet_weight', 'weight', 'curb_weight', 'dry_weight'] },
  { label: 'Seat height', keys: ['seat_height'] },
  { label: 'Wheelbase', keys: ['wheelbase'] },
  { label: 'Length', keys: ['length'] },
  { label: 'Capacity', keys: ['capacity', 'passengers'] },
];

/** The facts an infobox gives, as [label, text]; a dry weight says so. */
export function infoboxFacts(params: Record<string, string>): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const { label, keys } of FACTS) {
    const key = keys.find((k) => factText(params[k]));
    if (!key) continue;
    const text = factText(params[key])!;
    out.push([key === 'dry_weight' ? 'Dry weight' : label, text]);
  }
  return out;
}

/** Words of a name, lower case, letters and digits: "CBR1000RR (Fireblade)" → ["cbr1000rr", "fireblade"]. */
const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 || /\d/.test(w));

/**
 * Whether an article's title names the model: one of its words, or, for a
 * code like "CBR600RA", the letters and digits it begins with ("CBR600RR").
 */
export function namesModel(title: string, model: string): boolean {
  const titleWords = words(title);
  return words(model).some((word) =>
    titleWords.some((t) => {
      if (t === word) return true;
      const stem = /^([a-z]+\d+)/.exec(word)?.[1];
      return !!stem && stem.length >= 4 && t.startsWith(stem);
    }),
  );
}

/** Makes as Wikipedia's titles write them. */
const MAKE_TITLES: Record<string, string> = {
  'Indian Motorcycle': 'Indian',
  'Thomas Built': 'Thomas',
};

/** What a name adds to say the kind, which an article's title leaves out. */
const KIND_WORDS =
  /\s+(?:travel trailer|fifth wheel(?: trailer)?|toy hauler|trailer|motorhome|motor home|non-school bus|school bus|bus|truck)$/i;

/**
 * Articles a model may be at: "Harley-Davidson Street Glide", "Honda GL1800",
 * "Blue Bird Vision" for the "Vision School Bus". Never a shorter name: the
 * Harley-Davidson Street is another motorcycle than the Street Glide.
 */
export function articleTitles(make: string, model: string, codes: string[] = []): string[] {
  const maker = MAKE_TITLES[make] ?? make;
  const base = model.replace(/\s*\([^)]*\)/g, '').trim();
  const titles = [`${maker} ${base}`, ...codes.map((code) => `${maker} ${code}`)];
  const plain = base.replace(KIND_WORDS, '');
  if (plain !== base && plain) titles.push(`${maker} ${plain}`);
  return [...new Set(titles.map((t) => t.replace(/\s+/g, ' ').trim()))];
}

/** The first two sentences of each article, plain, by its title. */
export async function fetchExtracts(get: ApiGet, titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 20) {
    const body = (await get({
      action: 'query',
      prop: 'extracts',
      exintro: '1',
      explaintext: '1',
      exsentences: '2',
      exlimit: '20',
      redirects: '1',
      titles: unique.slice(i, i + 20).join('|'),
    })) as { query?: { pages?: Array<{ title: string; extract?: string }> } };
    for (const page of body.query?.pages ?? []) {
      const text = page.extract?.replace(/\s+/g, ' ').trim();
      if (text) out.set(page.title, text.length > 420 ? `${text.slice(0, 417)}…` : text);
    }
  }
  return out;
}
