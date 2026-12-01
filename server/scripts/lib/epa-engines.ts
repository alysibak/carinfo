/**
 * EPA's certification records for highway motorcycles and recreational
 * vehicles (off-highway motorcycles, ATVs, utility vehicles, snowmobiles):
 * each engine a maker certified, by model year, with its displacement and
 * the models it goes in, as EPA's spreadsheets give them. Public domain.
 * Read for scripts/build-vehicle-info.ts: the engine size of each model on
 * file. The page and its files are found as EPA lays them out on the day,
 * and the columns by the words their headers use.
 */
import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';
import { vehiclePath, type VehicleKindSlug } from '../../src/shared/vehicle-kinds.js';
import type { VehicleEngineFacts, VehiclesFile } from '../../src/types/vehicle.types.js';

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

const HEADER_WORDS = /manufacturer|model|displacement|engine\s*family|make/i;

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
  maker: string;
  /** The models the row names, as EPA writes them. */
  models: string[];
  year: number | null;
  /** Displacement, cubic centimetres. */
  cc: number;
  /** "ATV", "Snowmobile", "Class III"…, where the file says. */
  type?: string;
}

function column(headers: string[], ...patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const found = headers.find((h) => pattern.test(h));
    if (found) return found;
  }
  return undefined;
}

/** The rows of one file, read for their maker, models, year and displacement. */
export function engineRows(rows: Record<string, string>[]): EngineRow[] {
  const headers = [...new Set(rows.slice(0, 50).flatMap((row) => Object.keys(row)))];
  const makerCol = column(headers, /manufacturer/i, /^mfr/i, /company/i, /^make$/i);
  const modelCol = column(
    headers,
    /model\s*name/i,
    /^models?$/i,
    /vehicle\s*models?/i,
    /model(?!\s*year)/i,
  );
  const yearCol = column(headers, /model\s*year/i, /^my$/i, /^year$/i);
  const ccCol = column(headers, /displacement/i, /engine\s*size/i, /\bcc\b/i, /cubic/i);
  const typeCol = column(headers, /vehicle\s*type/i, /equipment\s*type/i, /category/i, /class/i);
  if (!makerCol || !ccCol) return [];
  const litres = /lit(?:er|re)|\(l\)|\bl\b/i.test(ccCol) && !/\bcc\b|cubic\s*cent/i.test(ccCol);
  const out: EngineRow[] = [];
  for (const row of rows) {
    const maker = row[makerCol]?.trim();
    const raw = Number.parseFloat((row[ccCol] ?? '').replace(/,/g, ''));
    if (!maker || !Number.isFinite(raw) || raw <= 0) continue;
    const cc = Math.round(litres || raw < 15 ? raw * 1000 : raw);
    if (cc < 20 || cc > 3000) continue;
    const year = yearCol ? Number.parseInt(row[yearCol] ?? '', 10) : Number.NaN;
    const models = modelCol
      ? (row[modelCol] ?? '')
          .split(/[,;\n/]|\s{2,}/)
          .map((m) => m.trim())
          .filter((m) => m.length >= 2 && m.length <= 60)
      : [];
    out.push({
      maker,
      models,
      year: Number.isFinite(year) && year > 1990 && year < 2100 ? year : null,
      cc,
      ...(typeCol && row[typeCol]?.trim() ? { type: row[typeCol].trim() } : {}),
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
  ranger: ['polaris'],
  rzr: ['polaris'],
  cfmoto: ['cfmoto', 'zhejiangcfmoto'],
  gasgas: ['ktm', 'gasgas'],
  husqvarna: ['ktm', 'husqvarna'],
  textron: ['arcticcat', 'textron'],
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

/** Each model on file of the kinds EPA certifies, with the engine sizes and years EPA lists for it. */
export function matchEngines(
  rows: EngineRow[],
  file: VehiclesFile,
): Record<string, VehicleEngineFacts> {
  const out: Record<string, VehicleEngineFacts> = {};
  const named = rows.filter((row) => row.models.length);
  for (const kind of ENGINE_KINDS) {
    for (const make of file.kinds[kind] ?? []) {
      const ofMake = named.filter((row) => makerMatches(make.name, row.maker));
      if (!ofMake.length) continue;
      for (const model of make.models) {
        const names = ourNames(model.name, model.aka);
        if (!names.length) continue;
        const hits = ofMake.filter((row) => modelMatches(names, row.models));
        if (!hits.length) continue;
        const sizes = hits.map((row) => row.cc);
        const years = hits.map((row) => row.year).filter((y): y is number => y != null);
        const types = [...new Set(hits.map((row) => row.type).filter(Boolean))] as string[];
        out[vehiclePath(kind, make.slug, model.slug)] = {
          cc: [Math.min(...sizes), Math.max(...sizes)],
          ...(years.length ? { years: [Math.min(...years), Math.max(...years)] } : {}),
          ...(types.length === 1 ? { type: types[0] } : {}),
          certificates: hits.length,
        };
      }
    }
  }
  return out;
}
