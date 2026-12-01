/**
 * EPA's certification records for highway motorcycles and recreational
 * vehicles (off-highway motorcycles, ATVs, utility vehicles, snowmobiles):
 * each engine a maker certified, by model year, with its displacement, its
 * cylinders and fuel system, and the models it goes in, as EPA's
 * spreadsheets give them. Public domain. Read for
 * scripts/build-vehicle-info.ts: the engine of each model on file, and the
 * models EPA certified that have no recall on file, so the site lists every
 * one. The page and its files are found as EPA lays them out on the day, and
 * the columns by the words their headers use.
 */
import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';
import { vehiclePath, vehicleSlug, type VehicleKindSlug } from '../../src/shared/vehicle-kinds.js';
import type {
  VehicleCatalogModel,
  VehicleEngineFacts,
  VehiclesFile,
} from '../../src/types/vehicle.types.js';
import { prettyMake, prettyName } from './vehicle-names.js';

export const EPA_CERT_PAGE =
  'https://www.epa.gov/compliance-and-fuel-economy-data/annual-certification-data-vehicles-engines-and-equipment';

/** The kinds EPA certifies engines for, by the files that cover them. */
export const ENGINE_KINDS: VehicleKindSlug[] = [
  'motorcycles',
  'three-wheelers',
  'scooters',
  'off-road',
  'snowmobiles',
];

export interface DataLink {
  url: string;
  text: string;
  group: 'motorcycles' | 'recreational';
}

/** Which of EPA's files a row is from: its kind of vehicle, before a maker's models say more. */
export type EngineSource = 'highway' | 'offroad' | 'snowmobile';

const DEFAULT_KIND: Record<EngineSource, VehicleKindSlug> = {
  highway: 'motorcycles',
  offroad: 'off-road',
  snowmobile: 'snowmobiles',
};

export function sourceOf(link: DataLink): EngineSource {
  if (/snowmobile/i.test(`${link.text} ${link.url}`)) return 'snowmobile';
  return link.group === 'recreational' ? 'offroad' : 'highway';
}

const decode = (text: string) =>
  text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#?\w+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function groupOf(words: string): DataLink['group'] | null {
  if (/marine|boat|vessel|aircraft|locomotive/i.test(words)) return null;
  if (
    /recreational|off[-\s]?(?:road|highway)|\batvs?\b|all[-\s]terrain|snowmobile|utility vehicle/i.test(
      words,
    )
  )
    return 'recreational';
  if (/motorcycle/i.test(words)) return 'motorcycles';
  return null;
}

/**
 * The links on one of EPA's pages, as data files of either group, or as
 * pages of their own that may hold them.
 */
export function certLinks(
  html: string,
  base = EPA_CERT_PAGE,
): { files: DataLink[]; pages: DataLink[] } {
  const files: DataLink[] = [];
  const pages: DataLink[] = [];
  const seen = new Set<string>();
  const anchor = /<a\s[^>]*?href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (let m = anchor.exec(html); m; m = anchor.exec(html)) {
    const href = m[1].trim();
    const text = decode(m[2]);
    let url: string;
    try {
      url = new URL(href, base).toString();
    } catch {
      continue;
    }
    if (seen.has(url)) continue;
    let path = url;
    try {
      path = decodeURIComponent(url);
    } catch {
      // A malformed escape: the URL as it is.
    }
    const group = groupOf(`${text} ${path}`);
    if (!group) continue;
    seen.add(url);
    const file = /\.(?:xlsx|xls|csv|zip)(?:\?|$)/i.test(url) || /\b(?:xlsx|csv)\b/i.test(text);
    if (file) files.push({ url, text, group });
    else if (/^https:\/\/www\.epa\.gov\//.test(url)) pages.push({ url, text, group });
  }
  return { files, pages };
}

/** A cell as text, whatever ExcelJS made of it. */
function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((part) => part.text).join('');
    if ('result' in value) return cellText(value.result as ExcelJS.CellValue);
    if ('text' in value) return String(value.text ?? '');
    return '';
  }
  return String(value);
}

const HEADER_WORDS = /manufacturer|model|displac|engine\s*family|make/i;

/**
 * Every sheet's rows, keyed by its header: the first row of the first twenty
 * that names a manufacturer, model, displacement or engine family.
 */
export async function sheetRows(buffer: Buffer, name: string): Promise<Record<string, string>[]> {
  if (/\.csv(?:\?|$)/i.test(name)) {
    return parse(buffer, {
      columns: (header: string[]) => header.map((h) => String(h ?? '').trim()),
      skip_empty_lines: true,
      relax_column_count: true,
      bom: true,
    }) as Record<string, string>[];
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const rows: Record<string, string>[] = [];
  for (const sheet of workbook.worksheets) {
    let headers: string[] | null = null;
    let headerAt = 0;
    for (let r = 1; r <= Math.min(20, sheet.rowCount) && !headers; r += 1) {
      const cells: string[] = [];
      sheet.getRow(r).eachCell({ includeEmpty: true }, (cell, col) => {
        cells[col] = cellText(cell.value).replace(/\s+/g, ' ').trim();
      });
      if (cells.filter((c) => c && HEADER_WORDS.test(c)).length >= 2) {
        headers = cells;
        headerAt = r;
      }
    }
    if (!headers) continue;
    const keys: string[] = headers;
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber <= headerAt) return;
      const record: Record<string, string> = {};
      row.eachCell({ includeEmpty: false }, (cell, col) => {
        const key = keys[col];
        if (key) record[key] = cellText(cell.value).trim();
      });
      if (Object.keys(record).length) rows.push(record);
    });
  }
  return rows;
}

export interface EngineRow {
  source: EngineSource;
  maker: string;
  /** Every name and code the row gives its models, for matching the models on file. */
  models: string[];
  /** The models' own names, one each ("XMAX", "YZF-R1"): what the list adds. */
  names: string[];
  /** The model EPA tested for the certificate, whose power and gearbox the row gives. */
  tested?: string;
  /** The tested model's rated power, kilowatts. */
  powerKw?: number;
  /** "6-speed manual". */
  gearbox?: string;
  year: number | null;
  /** Displacements, cubic centimetres: an engine family may hold several. */
  ccs: number[];
  /** "ATV", "Snowmobile", "Class III"…, where the file says. */
  type?: string;
  cylinders?: number;
  /** "4-Stroke", "2-Stroke". */
  cycle?: string;
  /** "Fuel Injection", "Carburetor". */
  fuelSystem?: string;
}

function column(headers: string[], ...patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const found = headers.find((h) => pattern.test(h));
    if (found) return found;
  }
  return undefined;
}

/** "1,746" and "649, 650" alike: every displacement in a cell, in cubic centimetres. */
function displacements(text: string, litres: boolean): number[] {
  const numbers = (text.replace(/(\d),(\d{3})(?!\d)/g, '$1$2').match(/\d+(?:\.\d+)?/g) ?? []).map(
    Number,
  );
  return numbers
    .map((n) => Math.round(litres || n < 15 ? n * 1000 : n))
    .filter((cc) => cc >= 20 && cc <= 3000);
}

/** A value as a page writes it: "FUEL INJECTION" → "Fuel injection". */
function plainWords(text: string | undefined): string | undefined {
  const value = text?.replace(/\s+/g, ' ').trim();
  if (!value || /^(?:n\/?a|none|-|0)$/i.test(value)) return undefined;
  if (/[a-z]/.test(value)) return value;
  return value.charAt(0) + value.slice(1).toLowerCase();
}

/** EPA's notes on a version, not part of a model's name: "Cal Model", "49-state", "see note below". */
const NOTES =
  /\b(?:cal(?:ifornia)?\.?|ca)\s*(?:models?|versions?|spec(?:ification)?s?)\b|\bcalifornia\b|\b(?:49|50)[-\s]?states?\b|\bversions?\b|\bsee\s+note\b.*$|\bnote\s+below\b/gi;

function cleanName(text: string): string {
  return text
    .replace(NOTES, ' ')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:\-–]+|[\s,;:\-–]+$/g, '')
    .trim();
}

/**
 * A maker's colour codes for one model ("CZD300JW", "CZD300KB", "CZD300LGY")
 * as the one model they are ("CZD300"): all capitals and digits, three or
 * more the same but for two or three letters after the last digit. Two
 * models a letter apart ("CRF450R", "CRF450RX") stay two.
 */
export function collapseCodes(names: string[]): string[] {
  const base = (name: string) => {
    if (!/^[A-Z0-9-]{5,}$/.test(name)) return null;
    const stem = name.replace(/[A-Z]{2,3}$/, '');
    return stem !== name && /\d$/.test(stem) && stem.length >= 4 ? stem : null;
  };
  const counts = new Map<string, number>();
  for (const name of names) {
    const stem = base(name);
    if (stem) counts.set(stem, (counts.get(stem) ?? 0) + 1);
  }
  return [
    ...new Set(
      names.map((name) => {
        const stem = base(name);
        return stem && (counts.get(stem) ?? 0) >= 3 ? stem : name;
      }),
    ),
  ];
}

/**
 * EPA's cell of models, read at its top level: "XMAX (CZD300JW, CZD300KB),
 * YZF-R1 (R1 Cal Model)" gives the names XMAX and YZF-R1, and the codes in
 * the brackets; an entry that is only a bracket ("(R1)") names its model; a
 * bracket on a line of its own belongs to the line before it.
 */
export function modelNames(cell: string): { names: string[]; codes: string[] } {
  const text = cell.replace(/\r/g, '').replace(/\n\s*(?=\()/g, ' ');
  const items: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;\n/]/.test(ch)) {
      items.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  items.push(current);
  const names: string[] = [];
  const codes: string[] = [];
  for (const item of items) {
    const outside = cleanName(item.replace(/\([^)]*\)?/g, ' '));
    const inside = [...item.matchAll(/\(([^)]*)\)?/g)]
      .flatMap((m) => m[1].split(/[,;/]/))
      .map(cleanName)
      .filter((code) => code.length >= 2 && code.length <= 40);
    const name = outside || inside[0] || '';
    if (name.length >= 2 && name.length <= 40 && /[a-z0-9]/i.test(name)) names.push(name);
    codes.push(...inside);
  }
  return { names: collapseCodes([...new Set(names)]), codes: [...new Set(codes)] };
}

/** "M" and "6" → "6-speed manual"; "CVT" → "CVT". */
function gearboxOf(type: string | undefined, speeds: string | undefined): string | undefined {
  const kind = (type ?? '').trim();
  const word = /cvt|continuously/i.test(kind)
    ? 'CVT'
    : /dct|dual/i.test(kind)
      ? 'dual-clutch'
      : /^a/i.test(kind)
        ? 'automatic'
        : /^m/i.test(kind)
          ? 'manual'
          : '';
  const n = Number.parseInt(speeds ?? '', 10);
  if (word === 'CVT') return 'CVT';
  if (Number.isFinite(n) && n > 0 && n <= 12) return word ? `${n}-speed ${word}` : `${n}-speed`;
  return word || undefined;
}

/** The rows of one file, read for their maker, models, year and engine. */
export function engineRows(rows: Record<string, string>[], source: EngineSource): EngineRow[] {
  const headers = [...new Set(rows.slice(0, 50).flatMap((row) => Object.keys(row)))];
  const makerCol = column(headers, /manufacturer\s*name/i, /manufacturer/i, /^mfr/i, /company/i);
  const modelCol = column(
    headers,
    /models?\s*certified/i,
    /model\s*name/i,
    /^models?$/i,
    /vehicle\s*models?/i,
    /major\s*applications/i,
  );
  const yearCol = column(headers, /model\s*year/i, /^my$/i, /^year$/i);
  // EPA writes "Displacment(s)" for the engine family's; its test vehicle's says "cc".
  const ccCol = column(headers, /^engine\s*displac/i, /displac/i, /engine\s*size/i, /\bcc\b/i);
  const typeCol = column(headers, /^category$/i, /vehicle\s*type/i, /equipment\s*type/i, /class/i);
  const cylCol = column(headers, /cylinders/i);
  const cycleCol = column(headers, /combustion\s*cycle/i, /engine\s*cycle/i);
  const fuelSystemCol = column(headers, /fuel\s*system/i);
  const testedCol = column(headers, /^edv\s*model/i);
  const powerCol = column(headers, /edv\s*rated\s*power/i, /rated\s*power/i);
  const powerUnitCol = column(headers, /power\s*units?/i);
  const gearCol = column(headers, /edv\s*transmission\s*type/i);
  const speedsCol = column(headers, /no\.?\s*speeds/i, /speeds/i);
  if (!makerCol || !ccCol) return [];
  const litres = /lit(?:er|re)|\(l\)/i.test(ccCol);
  const out: EngineRow[] = [];
  for (const row of rows) {
    const maker = row[makerCol]?.trim();
    const ccs = displacements(row[ccCol] ?? '', litres);
    if (!maker || !ccs.length) continue;
    const year = yearCol ? Number.parseInt(row[yearCol] ?? '', 10) : Number.NaN;
    const read = modelCol ? modelNames(row[modelCol] ?? '') : { names: [], codes: [] };
    const models = [...new Set([...read.names, ...read.codes])];
    const tested = testedCol ? cleanName(row[testedCol] ?? '') : '';
    const rated = powerCol ? Number.parseFloat(row[powerCol] ?? '') : Number.NaN;
    const unit = powerUnitCol ? (row[powerUnitCol] ?? '') : '';
    const powerKw =
      Number.isFinite(rated) && rated > 0
        ? /hp|horse/i.test(unit)
          ? rated / 1.341
          : rated
        : undefined;
    const gearbox = gearboxOf(
      gearCol ? row[gearCol] : undefined,
      speedsCol ? row[speedsCol] : undefined,
    );
    const cylinders = cylCol ? Number.parseInt(row[cylCol] ?? '', 10) : Number.NaN;
    const type = typeCol ? plainWords(row[typeCol]) : undefined;
    const cycle = cycleCol ? plainWords(row[cycleCol]) : undefined;
    const fuelSystem = fuelSystemCol ? plainWords(row[fuelSystemCol]) : undefined;
    out.push({
      source,
      maker,
      models,
      names: read.names,
      ...(tested.length >= 2 ? { tested } : {}),
      ...(powerKw && powerKw < 400 ? { powerKw: Math.round(powerKw * 10) / 10 } : {}),
      ...(gearbox ? { gearbox } : {}),
      year: Number.isFinite(year) && year > 1990 && year < 2100 ? year : null,
      ccs,
      ...(type ? { type } : {}),
      ...(Number.isFinite(cylinders) && cylinders > 0 && cylinders <= 12 ? { cylinders } : {}),
      ...(cycle ? { cycle } : {}),
      ...(fuelSystem ? { fuelSystem } : {}),
    });
  }
  return out;
}

const compact = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Makers EPA files under another name: the brand's company. */
const MAKER_NAMES: Record<string, string[]> = {
  canam: ['brp', 'bombardier'],
  skidoo: ['brp', 'bombardier'],
  lynx: ['brp', 'bombardier'],
  indianmotorcycle: ['polaris', 'indian'],
  indian: ['polaris', 'indian'],
  slingshot: ['polaris'],
  cfmoto: ['cfmoto', 'zhejiangcfmoto'],
  gasgas: ['ktm', 'gasgas'],
  husqvarna: ['ktm', 'husqvarna'],
  arcticcat: ['arcticcat', 'textron'],
};

function makerMatches(ours: string, theirs: string): boolean {
  const key = compact(ours);
  const epa = compact(theirs);
  if (key.length >= 3 && epa.includes(key)) return true;
  return (MAKER_NAMES[key] ?? []).some((name) => epa.includes(name));
}

/** A model's names to look for: its name, without what is in brackets, and the codes it is filed under. */
function ourNames(name: string, aka: string[] = []): string[] {
  const bare = name.replace(/\([^)]*\)/g, ' ');
  return [...new Set([bare, ...aka].map(compact).filter((n) => n.length >= 3))];
}

function modelMatches(names: string[], epaModels: string[]): boolean {
  return epaModels.some((m) => {
    const theirs = compact(m);
    if (theirs.length < 3) return false;
    return names.some(
      (ours) =>
        ours === theirs ||
        (ours.length >= 4 && theirs.includes(ours)) ||
        (theirs.length >= 4 && ours.includes(theirs)),
    );
  });
}

const mostOf = <T>(values: T[]): T | undefined => {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
};

/** What a model's rows say of its engine. */
function engineFacts(hits: EngineRow[], names: string[] = []): VehicleEngineFacts {
  const sizes = hits.flatMap((row) => row.ccs);
  const years = hits.map((row) => row.year).filter((y): y is number => y != null);
  const types = [...new Set(hits.map((row) => row.type).filter(Boolean))] as string[];
  const cylinders = mostOf(hits.map((row) => row.cylinders).filter((c): c is number => c != null));
  const cycle = mostOf(hits.map((row) => row.cycle).filter((c): c is string => !!c));
  const fuelSystem = mostOf(hits.map((row) => row.fuelSystem).filter((f): f is string => !!f));
  // The power and gearbox EPA measured are its tested model's: given where that is this one.
  const tested = hits
    .filter((row) => row.tested && modelMatches(names, [row.tested]))
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))[0];
  return {
    cc: [Math.min(...sizes), Math.max(...sizes)],
    ...(years.length ? { years: [Math.min(...years), Math.max(...years)] } : {}),
    ...(types.length === 1 ? { type: types[0] } : {}),
    ...(cylinders ? { cylinders } : {}),
    ...(cycle ? { cycle } : {}),
    ...(fuelSystem ? { fuelSystem } : {}),
    ...(tested?.powerKw ? { powerKw: tested.powerKw } : {}),
    ...(tested?.gearbox ? { gearbox: tested.gearbox } : {}),
    certificates: hits.length,
  };
}

interface Match {
  kind: VehicleKindSlug;
  make: { name: string; slug: string };
  path: string;
  names: string[];
  hits: EngineRow[];
}

function matches(rows: EngineRow[], file: VehiclesFile): Match[] {
  const out: Match[] = [];
  const named = rows.filter((row) => row.models.length);
  for (const kind of ENGINE_KINDS) {
    for (const make of file.kinds[kind] ?? []) {
      const ofMake = named.filter((row) => makerMatches(make.name, row.maker));
      if (!ofMake.length) continue;
      for (const model of make.models) {
        const names = ourNames(model.name, model.aka);
        if (!names.length) continue;
        const hits = ofMake.filter((row) => modelMatches(names, row.models));
        if (hits.length) {
          out.push({
            kind,
            make: { name: make.name, slug: make.slug },
            path: vehiclePath(kind, make.slug, model.slug),
            names,
            hits,
          });
        }
      }
    }
  }
  return out;
}

/** Each model on file of the kinds EPA certifies, with the engine EPA lists for it. */
export function matchEngines(
  rows: EngineRow[],
  file: VehiclesFile,
): Record<string, VehicleEngineFacts> {
  const out: Record<string, VehicleEngineFacts> = {};
  for (const match of matches(rows, file)) out[match.path] = engineFacts(match.hits, match.names);
  return out;
}

/** Names that are not a model's: "N/A", "All models", "See attached". */
const NOT_A_MODEL =
  /^(?:n\/?a|none|all(?:\s+models?)?|various|tbd|same|models?|see\b.*|[\d\s.-]+|abs|es|se|le|dx|basic|cafe|base|std|standard|special|limited|deluxe|touring|sport)$/i;

/** A maker's name without its company's legal form, whatever its case: "Amstar Motors LLC" → "Amstar Motors". */
export function brandName(maker: string): string {
  let out = maker.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 4; i++) {
    const next = out
      .replace(
        /[\s,]+(?:l\.?l\.?c\.?|inc\.?|ltd\.?|co\.?|corp\.?|corporation|company|limited|gmbh|s\.?p\.?a\.?|s\.?a\.?|ag|u\.?s\.?a\.?|usa)$/i,
        '',
      )
      .trim();
    if (next === out || !next) break;
    out = next;
  }
  return /[a-z]/.test(out) ? out : prettyMake(out);
}

/** A maker's code for one year's colours of a model ("CZD300LGY"): its stem ("CZD300"). */
function codeStem(name: string): string | null {
  if (!/^[A-Z0-9-]{5,}$/.test(name)) return null;
  const m = /^(.*\d)[A-Z]{1,4}$/.exec(name);
  return m && m[1].length >= 4 ? m[1] : null;
}

/** "HONDA CRF450R" under Honda → "CRF450R": the make's own name off the front. */
function withoutMake(name: string, make: string): string {
  const key = compact(make);
  const words = name.split(/\s+/);
  let acc = '';
  for (let i = 0; i < words.length - 1; i += 1) {
    acc += compact(words[i]);
    if (acc === key) return words.slice(i + 1).join(' ');
    if (!key.startsWith(acc)) break;
  }
  return name;
}

/**
 * The models EPA certified that are not on file, each under the make and kind
 * its maker's models on file are under ("BRP" snowmobiles under Ski-Doo, its
 * ATVs under Can-Am; one whose name begins as a make's model does goes with
 * that make), or else under the maker's own name and the kind its file is
 * for; with the engine EPA lists for each.
 */
export function buildCatalog(
  rows: EngineRow[],
  file: VehiclesFile,
): { models: VehicleCatalogModel[]; engines: Record<string, VehicleEngineFacts> } {
  const found = matches(rows, file);
  // Where each of EPA's makers' models on file are, by its file: the make and kind.
  const homes = new Map<
    string,
    Map<string, { kind: VehicleKindSlug; name: string; slug: string; n: number }>
  >();
  for (const match of found) {
    for (const row of match.hits) {
      const key = `${row.source}|${compact(row.maker)}`;
      const byHome = homes.get(key) ?? new Map();
      homes.set(key, byHome);
      const home = `${match.kind}|${match.make.slug}`;
      const entry = byHome.get(home) ?? { kind: match.kind, ...match.make, n: 0 };
      entry.n += 1;
      byHome.set(home, entry);
    }
  }
  const makeRecord = (kind: VehicleKindSlug, slug: string) =>
    (file.kinds[kind] ?? []).find((make) => make.slug === slug);
  const firstWord = (name: string) => compact(name.split(/\s+/)[0] ?? '');

  const models = new Map<
    string,
    { kind: VehicleKindSlug; make: string; makeSlug: string; name: string; hits: EngineRow[] }
  >();
  for (const row of rows) {
    if (row.year == null || !row.names.length) continue;
    const candidates = [...(homes.get(`${row.source}|${compact(row.maker)}`)?.values() ?? [])].sort(
      (a, b) => b.n - a.n,
    );
    for (const written of row.names) {
      // The make whose models this one's name begins as, else the maker's usual one, else the maker.
      const byName = candidates.find((home) =>
        makeRecord(home.kind, home.slug)?.models.some(
          (model) =>
            firstWord(model.name).length >= 3 && firstWord(model.name) === firstWord(written),
        ),
      );
      const home = byName ?? candidates[0];
      const kind = home?.kind ?? DEFAULT_KIND[row.source];
      const make = home?.name ?? brandName(row.maker);
      const makeSlug = home?.slug ?? vehicleSlug(make);
      if (!makeSlug) continue;
      const raw = withoutMake(written, make).replace(/^[\s\-–:]+|[\s\-–:]+$/g, '');
      if (raw.length < 2 || raw.length > 40 || NOT_A_MODEL.test(raw) || !/[a-z0-9]/i.test(raw))
        continue;
      // Already on file under this make: its engine was matched above.
      const onFile = makeRecord(kind, makeSlug)?.models.some((model) =>
        modelMatches(ourNames(model.name, model.aka), [raw]),
      );
      if (onFile) continue;
      const name = prettyName(raw);
      const slug = vehicleSlug(name);
      if (!slug) continue;
      const key = `${kind}|${makeSlug}|${compact(name)}`;
      const entry = models.get(key) ?? { kind, make, makeSlug, name, hits: [] };
      entry.hits.push(row);
      models.set(key, entry);
    }
  }

  // One model's codes a year ("CZD300LGY" in 2020, "CZD300ML" in 2021, their
  // colours and year letters): three or more of a stem, each of a year or two,
  // are the one model the stem names, or the model on file it begins.
  const stems = new Map<string, string[]>();
  for (const [key, entry] of models) {
    const stem = codeStem(entry.name);
    if (!stem) continue;
    const at = `${entry.kind}|${entry.makeSlug}|${stem}`;
    stems.set(at, [...(stems.get(at) ?? []), key]);
  }
  for (const [at, keys] of stems) {
    if (keys.length < 3) continue;
    const entries = keys.map((key) => models.get(key)!);
    const short = entries.filter((entry) => {
      const years = entry.hits.map((row) => row.year as number);
      return Math.max(...years) - Math.min(...years) <= 1;
    }).length;
    if (short < (entries.length * 2) / 3) continue;
    const [kind, makeSlug, stem] = at.split('|') as [VehicleKindSlug, string, string];
    for (const key of keys) models.delete(key);
    const onFile = makeRecord(kind, makeSlug)?.models.some((model) =>
      compact(model.name).startsWith(compact(stem)),
    );
    if (onFile) continue;
    models.set(`${kind}|${makeSlug}|${compact(stem)}`, {
      kind,
      make: entries[0].make,
      makeSlug,
      name: stem,
      hits: entries.flatMap((entry) => entry.hits),
    });
  }

  const out: VehicleCatalogModel[] = [];
  const engines: Record<string, VehicleEngineFacts> = {};
  const slugs = new Set<string>();
  for (const entry of models.values()) {
    const years = entry.hits.map((row) => row.year as number);
    const slug = vehicleSlug(entry.name);
    // Two of EPA's names to one address ("CRF-450R", "CRF 450R"): the first keeps it.
    if (slugs.has(`${entry.kind}|${entry.makeSlug}|${slug}`)) continue;
    slugs.add(`${entry.kind}|${entry.makeSlug}|${slug}`);
    out.push({
      kind: entry.kind,
      make: entry.make,
      makeSlug: entry.makeSlug,
      name: entry.name,
      slug,
      years: [Math.min(...years), Math.max(...years)],
    });
    engines[vehiclePath(entry.kind, entry.makeSlug, slug)] = engineFacts(
      entry.hits,
      ourNames(entry.name),
    );
  }
  out.sort(
    (a, b) =>
      a.kind.localeCompare(b.kind) ||
      a.make.localeCompare(b.make) ||
      a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
  return { models: out, engines };
}
