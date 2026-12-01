import { readFileSync } from 'fs';
import { resolveDataFile } from '../utils/data-paths.js';
import {
  VEHICLE_KINDS,
  isVehicleKind,
  vehiclePath,
  vehicleSlug,
  shelfFor,
  type VehicleKindSlug,
} from '../shared/vehicle-kinds.js';
import type {
  VehicleCatalogModel,
  VehicleComplaintYear,
  VehicleEngineFacts,
  VehicleIndex,
  VehicleInfoFile,
  VehicleKindPage,
  VehicleMakePage,
  VehicleMakeRecord,
  VehicleModelInfo,
  VehicleModelPage,
  VehicleModelRecord,
  VehicleModelSummary,
  VehicleRecentRecall,
  VehicleSearchResult,
  VehiclesFile,
} from '../types/vehicle.types.js';

/**
 * Motorcycles, motorhomes, trailers and the other kinds past the cars EPA
 * rates (shared/vehicle-kinds.ts): Transport Canada's recalls and NHTSA's
 * owner complaints by make, model and year, from data/vehicles.json
 * (scripts/build-vehicles.ts). Loaded on first use: most requests never ask.
 */

interface Loaded {
  file: VehiclesFile;
  makes: Map<VehicleKindSlug, Map<string, VehicleMakeRecord>>;
  search: SearchEntry[];
  /** Each recall's models, by its number: what the newest recalls take in. */
  recallModels: Map<string, RecallModel[]>;
}

interface RecallModel {
  kind: VehicleKindSlug;
  make: VehicleMakeRecord;
  model: VehicleModelRecord;
  years: number[];
}

interface SearchEntry {
  result: VehicleSearchResult;
  /** Its words, lower case: "harley", "davidson", "street", "glide", "flhx". */
  words: string[];
  /** Letters and digits only, lower case: "harleydavidsonstreetglideflhx". */
  compact: string;
  /** The model's own name, compacted ("streetglide"), or the make's for a make. */
  own: string;
  ownAka: string[];
  makeCompact: string;
}

let loaded: Loaded | null | undefined;
/** A model's page before it was moved to its own kind, by its page now: what was collected under it still finds it. */
let movedFrom = new Map<string, string>();
const infoPath = (path: string) => movedFrom.get(path) ?? path;
let info: VehicleInfoFile | null | undefined;

/** What each model is, from open sources (scripts/build-vehicle-info.ts), where collected. */
function vehicleInfo(): VehicleInfoFile | null {
  if (info === undefined) {
    const path = resolveDataFile('vehicle-info.json');
    info = null;
    if (path) {
      try {
        info = JSON.parse(readFileSync(path, 'utf8')) as VehicleInfoFile;
      } catch (err) {
        console.warn(`[vehicles] Failed to parse ${path}:`, (err as Error).message);
      }
    }
  }
  return info;
}

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const compact = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

function complaintTotal(model: VehicleModelRecord): number {
  return Object.values(model.complaints ?? {}).reduce((sum, year) => sum + year.complaints, 0);
}

/** The first and last model years on file: those with a recall or a complaint, or EPA certified. */
function span(model: VehicleModelRecord): { first: number; last: number } {
  const years = [
    ...model.recalls.flatMap((recall) => recall.years),
    ...Object.keys(model.complaints ?? {}).map(Number),
    ...(model.years ?? []),
  ];
  return { first: Math.min(...years), last: Math.max(...years) };
}

/**
 * The models EPA certified with no recall on file (scripts/build-vehicle-info.ts),
 * added to their makes, and a make of their own where it has none: the site
 * lists every model, not only those recalled.
 */
/** A maker's name without its company's legal form: "Amstar Motors LLC" → "Amstar Motors". */
function brandName(name: string): string {
  let out = name.trim();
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
  return out;
}

/** Kinds that are not cars: a car's article on one of their pages is a wrong match. */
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

/** An article about a car, matched to a motorcycle or the like by its name alone ("Honda 600"). */
function wrongKind(kind: VehicleKindSlug, info: VehicleModelInfo): boolean {
  if (!NOT_CARS.has(kind)) return false;
  const text = `${info.extract ?? ''} ${info.facts.map(([, value]) => value).join(' ')}`;
  return CAR_WORDS.test(text) && !NOT_CAR_WORDS.test(text);
}

/**
 * EPA's notes read as models by an earlier collection: "(CAL model)", "(see
 * note below)", "ABS)", half of a bracket. Not listed.
 */
export function notAModel(name: string): boolean {
  const text = name.trim();
  const open = (text.match(/\(/g) ?? []).length;
  const close = (text.match(/\)/g) ?? []).length;
  return (
    text.startsWith('(') ||
    open !== close ||
    /\b(?:see\s+note|note\s+below|cal(?:ifornia)?\.?\s*model)\b/i.test(text) ||
    text.replace(/[^a-z0-9]/gi, '').length < 3 ||
    // A bare number ("600", "50") names no model: the make's EPA certificate, its size.
    /^[\d\s.-]+$/.test(text) ||
    /^(?:abs|es|se|le|dx|basic|cafe|base|std|standard|special|limited|deluxe|touring|sport)$/i.test(
      text,
    )
  );
}

/** A maker's code for one year's colours of a model ("CZD300LGY"): its stem ("CZD300"). */
function codeStem(name: string): string | null {
  if (!/^[A-Z0-9-]{5,}$/.test(name)) return null;
  const m = /^(.*\d)[A-Z]{1,4}$/.exec(name);
  return m && m[1].length >= 4 ? m[1] : null;
}

/**
 * EPA lists some makers' models by a code a year ("CZD300LGY" in 2020,
 * "CZD300ML" in 2021): three or more codes of one stem, each of a year or
 * two, are one model, named by the stem, with their engines merged; or the
 * model on file the stem begins ("FJR13…" is the FJR1300), and not listed again.
 */
function foldCodes(
  catalog: VehicleCatalogModel[],
  file: VehiclesFile,
  engines: Record<string, VehicleEngineFacts> | undefined,
): VehicleCatalogModel[] {
  const groups = new Map<string, VehicleCatalogModel[]>();
  for (const entry of catalog) {
    const stem = codeStem(entry.name);
    if (!stem) continue;
    const key = `${entry.kind}|${entry.makeSlug}|${stem}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const folded = new Set<VehicleCatalogModel>();
  const added: VehicleCatalogModel[] = [];
  for (const [key, list] of groups) {
    if (list.length < 3) continue;
    const short = list.filter((e) => e.years[1] - e.years[0] <= 1).length;
    if (short < (list.length * 2) / 3) continue;
    const [kind, makeSlug, stem] = key.split('|') as [VehicleKindSlug, string, string];
    for (const entry of list) folded.add(entry);
    const onFile = file.kinds[kind]
      ?.find((make) => make.slug === makeSlug)
      ?.models.some((model) => compact(model.name).startsWith(compact(stem)));
    if (onFile) continue;
    const years: [number, number] = [
      Math.min(...list.map((e) => e.years[0])),
      Math.max(...list.map((e) => e.years[1])),
    ];
    const slug = vehicleSlug(stem);
    added.push({ kind, make: list[0].make, makeSlug, name: stem, slug, years });
    const facts = list
      .map((e) => engines?.[vehiclePath(kind, makeSlug, e.slug)])
      .filter((f): f is VehicleEngineFacts => !!f);
    if (engines && facts.length) {
      const [first] = facts;
      engines[vehiclePath(kind, makeSlug, slug)] = {
        cc: [Math.min(...facts.map((f) => f.cc[0])), Math.max(...facts.map((f) => f.cc[1]))],
        years,
        ...(first.type ? { type: first.type } : {}),
        ...(first.cylinders ? { cylinders: first.cylinders } : {}),
        ...(first.cycle ? { cycle: first.cycle } : {}),
        ...(first.fuelSystem ? { fuelSystem: first.fuelSystem } : {}),
        certificates: facts.reduce((n, f) => n + f.certificates, 0),
      };
    }
  }
  return [...catalog.filter((entry) => !folded.has(entry)), ...added];
}

/**
 * Trailers Transport Canada filed as motorhomes, and motorhomes as trailers,
 * moved to their own kind by what their names say; a model already there
 * takes their recalls.
 */
function reshelve(file: VehiclesFile): Map<string, string> {
  const moved = new Map<string, string>();
  const touched = new Set<VehicleKindSlug>();
  for (const from of ['motorhomes', 'trailers'] as const) {
    for (const make of file.kinds[from] ?? []) {
      const stay: VehicleModelRecord[] = [];
      for (const model of make.models) {
        const to = shelfFor(from, model.name);
        if (to === from) {
          stay.push(model);
          continue;
        }
        const makes = (file.kinds[to] ??= []);
        let target = makes.find((m) => m.slug === make.slug);
        if (!target) {
          target = { name: make.name, slug: make.slug, models: [] };
          makes.push(target);
        }
        const same = target.models.find((m) => m.slug === model.slug);
        if (same) {
          const known = new Set(same.recalls.map((r) => r.number));
          same.recalls.push(...model.recalls.filter((r) => !known.has(r.number)));
        } else {
          target.models.push(model);
          moved.set(
            vehiclePath(to, make.slug, model.slug),
            vehiclePath(from, make.slug, model.slug),
          );
        }
        touched.add(to);
      }
      make.models = stay;
    }
    file.kinds[from] = (file.kinds[from] ?? []).filter((make) => make.models.length);
  }
  for (const kind of touched) {
    file.kinds[kind]?.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }
  return moved;
}

function addCatalog(
  file: VehiclesFile,
  catalog: VehicleInfoFile['catalog'],
  /** Whether a model EPA listed has more to show than its engine: an article of its own. */
  keep: (entry: VehicleCatalogModel) => boolean,
): void {
  if (!catalog?.length) return;
  const touched = new Set<VehicleKindSlug>();
  for (const entry of catalog) {
    if (!isVehicleKind(entry.kind) || entry.years[0] > entry.years[1]) continue;
    if (notAModel(entry.name) || !keep(entry)) continue;
    const makes = (file.kinds[entry.kind] ??= []);
    let make = makes.find((m) => m.slug === entry.makeSlug);
    if (!make) {
      make = { name: brandName(entry.make), slug: entry.makeSlug, models: [] };
      makes.push(make);
      touched.add(entry.kind);
    }
    if (make.models.some((m) => m.slug === entry.slug)) continue;
    make.models.push({ name: entry.name, slug: entry.slug, recalls: [], years: entry.years });
  }
  for (const kind of touched) {
    file.kinds[kind]?.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }
}

function load(): Loaded | null {
  if (loaded !== undefined) return loaded;
  const path = resolveDataFile('vehicles.json');
  if (!path) {
    loaded = null;
    return loaded;
  }
  const file = JSON.parse(readFileSync(path, 'utf8')) as VehiclesFile;
  const extra = vehicleInfo();
  // A model EPA lists joins the list only with its own article: an engine size
  // alone made thousands of pages with nothing else to say.
  addCatalog(file, foldCodes(extra?.catalog ?? [], file, extra?.engines), (entry) => {
    const article = extra?.models[vehiclePath(entry.kind, entry.makeSlug, entry.slug)];
    return !!article && !wrongKind(entry.kind, article);
  });
  movedFrom = reshelve(file);
  const makes = new Map<VehicleKindSlug, Map<string, VehicleMakeRecord>>();
  const search: SearchEntry[] = [];
  for (const { slug: kind } of VEHICLE_KINDS) {
    const list = file.kinds[kind] ?? [];
    makes.set(kind, new Map(list.map((make) => [make.slug, make])));
    for (const make of list) {
      const makeWords = words(make.name);
      const makeCompact = compact(make.name);
      const years = make.models.map(span);
      search.push({
        result: {
          kind,
          make: make.name,
          name: make.name,
          path: vehiclePath(kind, make.slug),
          count: make.models.length,
          type: 'make',
          first: Math.min(...years.map((y) => y.first)),
          last: Math.max(...years.map((y) => y.last)),
        },
        words: makeWords,
        compact: makeCompact,
        own: makeCompact,
        ownAka: [],
        makeCompact,
      });
      for (const model of make.models) {
        const aka = [...(model.aka ?? []), ...(model.filedAs ?? [])];
        const { first, last } = span(model);
        search.push({
          result: {
            kind,
            make: make.name,
            name: model.name,
            path: vehiclePath(kind, make.slug, model.slug),
            count: model.recalls.length,
            type: 'model',
            first,
            last,
          },
          words: [...makeWords, ...words(model.name), ...aka.flatMap(words)],
          compact: makeCompact + compact(model.name) + aka.map(compact).join(''),
          own: compact(model.name.replace(/\([^)]*\)/g, '')),
          ownAka: [compact(model.name), ...aka.map(compact)],
          makeCompact,
        });
      }
    }
  }
  const recallModels = new Map<string, RecallModel[]>();
  for (const [kind, kindMakes] of makes) {
    for (const make of kindMakes.values()) {
      for (const model of make.models) {
        for (const recall of model.recalls) {
          const list = recallModels.get(recall.number) ?? [];
          list.push({ kind, make, model, years: recall.years });
          recallModels.set(recall.number, list);
        }
      }
    }
  }
  loaded = { file, makes, search, recallModels };
  return loaded;
}

/** For tests: forget the file read, so the next call reads it again. */
export function __resetVehicles(): void {
  loaded = undefined;
  info = undefined;
}

function uniqueRecalls(models: readonly VehicleModelRecord[]): number {
  return new Set(models.flatMap((model) => model.recalls.map((recall) => recall.number))).size;
}

/** Every kind with its counts, for the page at /vehicles. */
export function getVehicleIndex(): VehicleIndex | null {
  const data = load();
  if (!data) return null;
  return {
    kinds: VEHICLE_KINDS.flatMap(({ slug: kind }) => {
      const makes = [...(data.makes.get(kind)?.values() ?? [])];
      if (!makes.length) return [];
      const models = makes.flatMap((make) => make.models);
      return [
        {
          kind,
          makes: makes.length,
          models: models.length,
          recalls: uniqueRecalls(models),
          topMakes: [...makes]
            .sort((a, b) => b.models.length - a.models.length || a.name.localeCompare(b.name))
            .slice(0, 6)
            .map((make) => ({ name: make.name, slug: make.slug })),
        },
      ];
    }),
    latest: newestVehicleRecalls(undefined, 8),
    ...(data.file.newest ? { newest: data.file.newest } : {}),
  };
}

/** A kind's makes, A to Z. */
export function getVehicleKind(kind: string): VehicleKindPage | null {
  const data = load();
  if (!data || !isVehicleKind(kind)) return null;
  const makes = [...(data.makes.get(kind)?.values() ?? [])];
  if (!makes.length) return null;
  return {
    kind,
    makes: makes.map((make) => {
      const years = make.models.map(span);
      return {
        name: make.name,
        slug: make.slug,
        path: vehiclePath(kind, make.slug),
        models: make.models.length,
        recalls: uniqueRecalls(make.models),
        first: Math.min(...years.map((y) => y.first)),
        last: Math.max(...years.map((y) => y.last)),
      };
    }),
    recalls: uniqueRecalls(makes.flatMap((make) => make.models)),
    latest: newestVehicleRecalls(kind, 6),
    ...(data.file.newest ? { newest: data.file.newest } : {}),
  };
}

function modelSummary(
  kind: VehicleKindSlug,
  make: VehicleMakeRecord,
  model: VehicleModelRecord,
  recallDate: (number: string) => string | undefined,
): VehicleModelSummary {
  const latest = model.recalls[0] ? recallDate(model.recalls[0].number) : undefined;
  const extra = vehicleInfo();
  const path = infoPath(vehiclePath(kind, make.slug, model.slug));
  const epaOnly =
    !!model.years &&
    !model.recalls.length &&
    !model.complaints &&
    !extra?.models[path] &&
    !extra?.photos?.[path];
  const article =
    extra?.models[path] && !wrongKind(kind, extra.models[path]) ? extra.models[path] : undefined;
  const photo = article?.photo ?? extra?.photos?.[path];
  const cc = extra?.engines?.[path]?.cc;
  return {
    name: model.name,
    slug: model.slug,
    path: vehiclePath(kind, make.slug, model.slug),
    ...(model.aka ? { aka: model.aka } : {}),
    recalls: model.recalls.length,
    complaints: complaintTotal(model),
    ...span(model),
    ...(latest ? { latest } : {}),
    ...(epaOnly ? { epaOnly: true } : {}),
    ...(cc ? { cc } : {}),
    // Commons' thumbnail at a list's size: its address names the width.
    ...(photo ? { thumb: photo.src.replace(/\/\d+px-/, '/120px-') } : {}),
  };
}

/** A make's models within a kind. */
export function getVehicleMake(kind: string, makeSlug: string): VehicleMakePage | null {
  const data = load();
  if (!data || !isVehicleKind(kind)) return null;
  const make = data.makes.get(kind)?.get(makeSlug.toLowerCase());
  if (!make) return null;
  const date = (number: string) => data.file.recalls[number]?.date;
  return {
    kind,
    name: make.name,
    slug: make.slug,
    path: vehiclePath(kind, make.slug),
    models: make.models.map((model) => modelSummary(kind, make, model, date)),
    recalls: uniqueRecalls(make.models),
    ...(vehicleInfo()?.makes?.[make.slug] ? { maker: vehicleInfo()!.makes![make.slug] } : {}),
  };
}

/** A model's recalls and complaints, year by year. */
export function getVehicleModel(
  kind: string,
  makeSlug: string,
  modelSlug: string,
): VehicleModelPage | null {
  const data = load();
  if (!data || !isVehicleKind(kind)) return null;
  const make = data.makes.get(kind)?.get(makeSlug.toLowerCase());
  const model = make?.models.find((m) => m.slug === modelSlug.toLowerCase());
  if (!make || !model) return null;
  const { first, last } = span(model);
  const byYear = new Map<number, { recalls: number; complaints: number }>();
  for (const recall of model.recalls) {
    for (const year of recall.years) {
      const entry = byYear.get(year) ?? { recalls: 0, complaints: 0 };
      entry.recalls++;
      byYear.set(year, entry);
    }
  }
  for (const [year, summary] of Object.entries(model.complaints ?? {}) as Array<
    [string, VehicleComplaintYear]
  >) {
    const entry = byYear.get(Number(year)) ?? { recalls: 0, complaints: 0 };
    entry.complaints = summary.complaints;
    byYear.set(Number(year), entry);
  }
  const recalls = model.recalls.flatMap((entry) => {
    const record = data.file.recalls[entry.number];
    return record ? [{ ...record, ...entry }] : [];
  });
  // The make's newest models, then A to Z, for a way on.
  const siblings = make.models
    .filter((m) => m !== model)
    .sort((a, b) => span(b).last - span(a).last || a.name.localeCompare(b.name))
    .slice(0, 8)
    .map((m) => ({
      name: m.name,
      path: vehiclePath(kind, make.slug, m.slug),
      recalls: m.recalls.length,
    }));
  return {
    kind,
    make: { name: make.name, slug: make.slug, path: vehiclePath(kind, make.slug) },
    name: model.name,
    slug: model.slug,
    path: vehiclePath(kind, make.slug, model.slug),
    ...(model.aka ? { aka: model.aka } : {}),
    years: [...byYear].sort((a, b) => a[0] - b[0]).map(([year, counts]) => ({ year, ...counts })),
    first,
    last,
    recalls,
    ...(model.complaints ? { complaints: model.complaints } : {}),
    ...(model.filedAs ? { filedAs: model.filedAs } : {}),
    ...(() => {
      const extra = vehicleInfo();
      const path = infoPath(vehiclePath(kind, make.slug, model.slug));
      return {
        ...(extra?.models[path] && !wrongKind(kind, extra.models[path])
          ? { info: extra.models[path] }
          : {}),
        ...(extra?.tires[path] ? { tireGrades: extra.tires[path] } : {}),
        ...(extra?.engines?.[path] ? { engine: extra.engines[path] } : {}),
        ...((!extra?.models[path]?.photo || wrongKind(kind, extra.models[path])) &&
        extra?.photos?.[path]
          ? { photo: extra.photos[path] }
          : {}),
        ...(extra?.makes?.[make.slug] ? { maker: extra.makes[make.slug] } : {}),
      };
    })(),
    siblings,
    builtAt: data.file.builtAt,
    ...(data.file.newest ? { newest: data.file.newest } : {}),
  };
}

/**
 * Makes and models by name, across every kind: "street glide", "flhx",
 * "harley", "gl1800", "ski-doo summit". Every word of the query is in the
 * name (a word begins with it, or the name holds it: "1800" in "GL1800");
 * the name itself, then a make, then the most recalls first.
 */
export function searchVehicles(
  query: string,
  limit = 12,
  /** One kind only: a kind's page searches its own makes and models. */
  kind?: string,
): VehicleSearchResult[] {
  const data = load();
  const tokens = words(query).slice(0, 6);
  if (!data || !tokens.length) return [];
  const whole = tokens.join('');
  const scored: Array<{ entry: SearchEntry; score: number; exact: boolean }> = [];
  for (const entry of data.search) {
    if (kind && entry.result.kind !== kind) continue;
    let score = 0;
    let all = true;
    for (const token of tokens) {
      if (entry.words.includes(token)) score += 3;
      else if (entry.words.some((word) => word.startsWith(token))) score += 2;
      else if (token.length >= 2 && entry.compact.includes(token)) score += 1;
      else {
        all = false;
        break;
      }
    }
    if (!all) continue;
    // The name itself, with or without the make: "street glide", "harley street glide".
    const exact =
      entry.own === whole ||
      entry.ownAka.includes(whole) ||
      entry.makeCompact + entry.own === whole ||
      entry.ownAka.some((aka) => entry.makeCompact + aka === whole);
    if (exact) score += 12;
    else if (entry.result.type === 'make' && entry.makeCompact.startsWith(whole)) score += 10;
    scored.push({ entry, score, exact });
  }
  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.entry.result.type === 'make' ? -1 : 0) - (b.entry.result.type === 'make' ? -1 : 0) ||
        b.entry.result.count - a.entry.result.count ||
        a.entry.result.name.localeCompare(b.entry.result.name),
    )
    .slice(0, limit)
    .map(({ entry, exact }) => (exact ? { ...entry.result, exact } : entry.result));
}

/**
 * The newest recalls on file, of one kind or every kind, each with the
 * models it takes in (the first few) and a link to the first's year.
 */
export function newestVehicleRecalls(kind?: string, limit = 8): VehicleRecentRecall[] {
  const data = load();
  if (!data || (kind && !isVehicleKind(kind))) return [];
  const numbers = [...data.recallModels.keys()]
    .filter((number) => !kind || data.recallModels.get(number)!.some((m) => m.kind === kind))
    .sort(
      (a, b) =>
        (data.file.recalls[b]?.date ?? '').localeCompare(data.file.recalls[a]?.date ?? '') ||
        b.localeCompare(a),
    )
    .slice(0, limit);
  return numbers.flatMap((number) => {
    const record = data.file.recalls[number];
    if (!record) return [];
    const models = data.recallModels
      .get(number)!
      .filter((m) => !kind || m.kind === kind)
      // The model with the most years first: the one the recall is mostly about.
      .sort((a, b) => b.years.length - a.years.length || a.model.name.localeCompare(b.model.name));
    const lead = models[0];
    const year = lead.years[lead.years.length - 1];
    return [
      {
        number,
        date: record.date,
        system: record.system,
        summary: record.summary,
        ...(record.units ? { units: record.units } : {}),
        kind: lead.kind,
        models: models.slice(0, 3).map((m) => ({
          make: m.make.name,
          name: m.model.name,
          path: vehiclePath(m.kind, m.make.slug, m.model.slug),
          first: m.years[0],
          last: m.years[m.years.length - 1],
        })),
        more: Math.max(0, models.length - 3),
        path: `${vehiclePath(lead.kind, lead.make.slug, lead.model.slug)}/${year}`,
      },
    ];
  });
}

/**
 * Every page past the cars for the sitemap: the kinds, their makes and
 * models, with the newest recall on each (models with one recently first).
 */
export function vehicleSitemapPages(): Array<{ path: string; latest?: string; level: number }> {
  const data = load();
  if (!data) return [];
  const pages: Array<{ path: string; latest?: string; level: number }> = [
    { path: '/vehicles', ...(data.file.newest ? { latest: data.file.newest } : {}), level: 0 },
  ];
  for (const [kind, makes] of data.makes) {
    if (!makes.size) continue;
    pages.push({ path: `/${kind}`, level: 1 });
    for (const make of makes.values()) {
      pages.push({ path: vehiclePath(kind, make.slug), level: 2 });
      for (const model of make.models) {
        const latest = model.recalls[0]
          ? data.file.recalls[model.recalls[0].number]?.date
          : undefined;
        pages.push({
          path: vehiclePath(kind, make.slug, model.slug),
          ...(latest ? { latest } : {}),
          level: 3,
        });
      }
    }
  }
  return pages;
}

/** A suggestion for the search box: a make or model past the cars, to open its page. */
export interface VehicleSuggestion {
  id: string;
  label: string;
  query: string;
  path: string;
  vehicle: Pick<VehicleSearchResult, 'kind' | 'type' | 'count' | 'first' | 'last'>;
}

/**
 * What the search box offers past the cars as it is typed: a model the query
 * names whole ("street glide", "f-250"), or a make it begins ("harle" for
 * Harley-Davidson), the kind with the most models first.
 */
export function vehicleSuggestions(query: string, limit = 2): VehicleSuggestion[] {
  const whole = compact(query);
  if (whole.length < 3) return [];
  const found = searchVehicles(query, 12).filter(
    (r) => r.exact || (r.type === 'make' && compact(r.make).startsWith(whole)),
  );
  return found.slice(0, limit).map((r) => ({
    id: `vehicle:${r.path}`,
    label: r.type === 'make' ? r.make : `${r.make} ${r.name}`,
    query: query.trim(),
    path: r.path,
    vehicle: {
      kind: r.kind,
      type: r.type,
      count: r.count,
      ...(r.first != null ? { first: r.first } : {}),
      ...(r.last != null ? { last: r.last } : {}),
    },
  }));
}

/**
 * The kinds a VIN's vehicle type (NHTSA's decoder: "MOTORCYCLE", "TRAILER",
 * "BUS", "INCOMPLETE VEHICLE") may be among. A car's, none: the car pages
 * have it.
 */
const VIN_TYPES: Array<[RegExp, VehicleKindSlug[]]> = [
  [/motorcycle/i, ['motorcycles', 'three-wheelers', 'scooters', 'off-road']],
  [/trailer/i, ['trailers']],
  [/\bbus\b/i, ['buses']],
  [/low speed/i, ['off-road', 'scooters']],
  [/off road/i, ['off-road', 'snowmobiles', 'motorcycles']],
  [/incomplete/i, ['motorhomes', 'heavy-duty', 'commercial-trucks', 'buses']],
  [/truck/i, ['heavy-duty', 'commercial-trucks']],
  [/multipurpose|mpv/i, ['heavy-duty', 'motorhomes']],
];

/**
 * The page past the cars a decoded VIN is, where the car pages have none: its
 * model's (that year's, where its years take the year in), or its make's
 * within the kinds its type allows.
 */
export function vehicleForVin(decoded: {
  make?: string;
  model?: string;
  year?: number;
  vehicleType?: string;
}): VehicleSearchResult | null {
  const kinds = new Set(
    VIN_TYPES.filter(([type]) => type.test(decoded.vehicleType ?? '')).flatMap(([, k]) => k),
  );
  if (!kinds.size || !decoded.make) return null;
  const make = compact(decoded.make);
  const sameMake = (result: VehicleSearchResult) => {
    const name = compact(result.make);
    return name.startsWith(make) || make.startsWith(name);
  };
  const ofKinds = (results: VehicleSearchResult[]) =>
    results.filter((r) => kinds.has(r.kind) && sameMake(r));
  const year = decoded.year;
  const fits = (r: VehicleSearchResult) =>
    year == null || r.first == null || r.last == null || (year >= r.first && year <= r.last);
  if (decoded.model) {
    const models = ofKinds(searchVehicles(`${decoded.make} ${decoded.model}`, 30)).filter(
      (r) => r.type === 'model',
    );
    const model = models.find((r) => r.exact && fits(r)) ?? models.find(fits);
    if (model) {
      return year && fits(model) && model.first != null
        ? { ...model, path: `${model.path}/${year}` }
        : model;
    }
  }
  const makes = ofKinds(searchVehicles(decoded.make, 30)).filter((r) => r.type === 'make');
  return makes.sort((a, b) => b.count - a.count)[0] ?? null;
}

/** When the records were built and how far they run, for the page footers. */
export function vehicleRecordDates(): { builtAt?: string; newest?: string } {
  const data = load();
  return data ? { builtAt: data.file.builtAt, newest: data.file.newest } : {};
}
