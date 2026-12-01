/**
 * Transport Canada's recalls for what the car pages do not cover —
 * motorcycles, motorhomes, trailers, ATVs and side-by-sides, snowmobiles,
 * three-wheelers, scooters, child car seats, tires, heavy trucks and buses —
 * by kind, make, model and model year, with NHTSA's owner complaints where
 * its names for a model match: data/vehicles.json, for the pages at
 * /motorcycles and the rest (shared/vehicle-kinds.ts).
 *
 * Transport Canada files a recall's rows under one category, so a recall
 * that takes in cars and motorcycles lists an Accord as a motorcycle: a row
 * for a car the site lists is left to the car pages. A complaint NHTSA files
 * under a car's name is too.
 *
 * Usage: tsx scripts/build-vehicles.ts <folder with the public data>
 */
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'fs';
import { createGunzip } from 'zlib';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse';
import { getAllCars, modelLineKey } from '../src/services/car.service.js';
import { govModelIndex } from '../src/utils/gov-models.js';
import {
  VEHICLE_KINDS,
  vehicleSlug,
  type VehicleKindSlug,
  shelfFor,
} from '../src/shared/vehicle-kinds.js';
import type {
  VehicleComplaintYear,
  VehicleMakeRecord,
  VehicleModelRecord,
  VehicleRecallRecord,
  VehiclesFile,
} from '../src/types/vehicle.types.js';
import {
  compactKey,
  heavyDutyFamily,
  makeKey,
  modelParts,
  plainNotice,
  prettyMake,
  prettyName,
  splitTireSize,
} from './lib/vehicle-names.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(scriptDir, '..', 'data');
const folder = resolve(process.argv[2] ?? join(DATA, 'public'));

/** Older than this, a recall is history: few such vehicles are still bought. */
const FIRST_YEAR = 1990;
const LAST_YEAR = new Date().getFullYear() + 2;
/** Recalls in the plain sense, as on the car pages (build-safety-records.ts). */
const RECALL_TYPES = /^(?:Safety|Compliance) (?:Mfr|TC)$/;
/** The parts a model year's complaints name most that are kept. */
const COMPLAINT_PARTS = 5;

/** Makers' own spellings, where capitals or a word apart read wrong. */
const MAKE_NAMES: Record<string, string> = {
  CANAM: 'Can-Am',
  GASGAS: 'GasGas',
  BFGOODRICH: 'BFGoodrich',
  EZGO: 'E-Z-GO',
  MOTOMASTER: 'MotoMaster',
  KYMCO: 'KYMCO',
  SKIDOO: 'Ski-Doo',
  HARLEYDAVIDSON: 'Harley-Davidson',
  MERCEDESBENZ: 'Mercedes-Benz',
  BRP: 'BRP',
  MVAGUSTA: 'MV Agusta',
  TVS: 'TVS',
  SSR: 'SSR',
  CFMOTO: 'CFMOTO',
  SCHWINN: 'Schwinn',
  NORTHSHORE: 'Northshore',
  SEADOO: 'Sea-Doo',
  BRIGHTDROP: 'BrightDrop',
};

/** A model filed under its make's name alone: client/src/utils/vehicleKinds.ts translates it. */
const UNNAMED_MODEL = '(model not named)';

/** Models whose makers write them otherwise than capitals read. */
const MODEL_NAMES: Record<string, string> = {
  PROMASTER: 'ProMaster',
};

/** Transport Canada's categories for cars and light trucks: the car pages' (build-safety-records.ts). */
const PASSENGER = new Set(['Car', 'SUV', 'Light Truck & Van', 'Minivan']);

const CATEGORY_KIND = new Map<string, VehicleKindSlug>(
  VEHICLE_KINDS.flatMap((kind) => kind.categories.map((c) => [c, kind.slug] as const)),
);
/** A snowmobile maker's competition machine is a snowmobile, not a dirt bike. */
const SNOWMOBILE_MAKES = new Set(['SKIDOO', 'LYNX']);

interface ModelBuild {
  key: string;
  /** Each way the model is written (without its codes), with its rows. */
  bases: Map<string, number>;
  codes: Map<string, number>;
  recalls: Map<string, { years: Set<number>; sizes: Set<string> }>;
  complaints: Map<number, VehicleComplaintYear>;
  filedAs: Set<string>;
  /** Every key a record's name may match it on: its name, with and without codes. */
  keys: Set<string>;
}

interface MakeBuild {
  key: string;
  names: Map<string, number>;
  models: Map<string, ModelBuild>;
}

const bump = (counts: Map<string, number>, key: string) =>
  counts.set(key, (counts.get(key) ?? 0) + 1);

/** The way most rows write it; of those tied, the longest. */
function mostWritten(counts: Map<string, number>): string {
  return [...counts].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
}

function top(counts: Map<string, number>, n = 25): string {
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => `${name} (${count})`)
    .join(', ');
}

async function main(): Promise<void> {
  const csvPath = join(folder, 'canada-recalls', 'vrdb_full_monthly.csv.gz');
  if (!existsSync(csvPath)) throw new Error(`No Transport Canada recalls at ${csvPath}`);
  const cars = govModelIndex(getAllCars(), modelLineKey);

  const kinds = new Map<VehicleKindSlug, Map<string, MakeBuild>>();
  const recalls: Record<string, VehicleRecallRecord> = {};
  let rows = 0;
  let carRows = 0;
  const leftAsCars = new Map<string, number>();

  const parser = createReadStream(csvPath)
    .pipe(createGunzip())
    .pipe(parse({ columns: true, bom: true, relax_column_count: true, relax_quotes: true }));
  for await (const row of parser as AsyncIterable<Record<string, string>>) {
    let kind = CATEGORY_KIND.get(row.CATEGORY_ETXT);
    const passenger = PASSENGER.has(row.CATEGORY_ETXT);
    if ((!kind && !passenger) || !RECALL_TYPES.test(row.NOTIFICATION_TYPE_ETXT)) continue;
    const year = Math.round(Number(row.YEAR));
    const number = row.RECALL_NUMBER_NUM?.trim();
    const make = row.MAKE_NAME_NM?.trim();
    let model = row.MODEL_NAME_NM?.trim();
    if (!(year >= FIRST_YEAR && year <= LAST_YEAR) || !number || !make || !model) continue;
    const mKey = makeKey(make);
    if (!mKey) continue;
    if (row.CATEGORY_ETXT === 'Competition Vehicle' && SNOWMOBILE_MAKES.has(mKey)) {
      kind = 'snowmobiles';
    }
    if (cars.match(make, model, year)) {
      if (!passenger) {
        carRows++;
        bump(leftAsCars, `${make} ${model}`);
      }
      continue;
    }
    // A heavy-duty pickup or van, filed with the cars or the heavy trucks.
    const original = model;
    if (passenger || kind === 'commercial-trucks') {
      const family = heavyDutyFamily(make, model);
      if (family) {
        kind = 'heavy-duty';
        model = family;
      } else if (passenger) {
        continue;
      }
    }
    if (!kind) continue;
    // A trailer filed as a motorhome, or a motorhome as a trailer: its name says which.
    kind = shelfFor(kind, model);
    rows++;

    // A tire is filed by its line and size: the line is the model, the sizes listed.
    const tire = kind === 'tires' ? splitTireSize(model) : null;
    const { base, codes } = modelParts(tire ? tire.line : model);
    const key = compactKey(base);
    if (!key) continue;

    const makes = kinds.get(kind) ?? new Map<string, MakeBuild>();
    kinds.set(kind, makes);
    const makeBuild = makes.get(mKey) ?? { key: mKey, names: new Map(), models: new Map() };
    makes.set(mKey, makeBuild);
    bump(makeBuild.names, make);
    const modelBuild = makeBuild.models.get(key) ?? {
      key,
      bases: new Map(),
      codes: new Map(),
      recalls: new Map(),
      complaints: new Map(),
      filedAs: new Set(),
      keys: new Set([key]),
    };
    makeBuild.models.set(key, modelBuild);
    bump(modelBuild.bases, base);
    for (const code of codes) {
      bump(modelBuild.codes, code);
      modelBuild.keys.add(compactKey(code));
    }
    modelBuild.keys.add(compactKey(tire ? tire.line : model));
    modelBuild.keys.add(compactKey(original));

    const entry = modelBuild.recalls.get(number) ?? { years: new Set(), sizes: new Set() };
    modelBuild.recalls.set(number, entry);
    entry.years.add(year);
    if (tire?.size) entry.sizes.add(tire.size);

    const units = Number(row.UNIT_AFFECTED_NBR) || 0;
    const existing = recalls[number];
    if (existing) {
      if (units > (existing.units ?? 0)) existing.units = units;
    } else {
      const maker = row.MANUFACTURER_RECALL_NO_TXT?.trim();
      recalls[number] = {
        date: row.RECALL_DATE_DTE?.trim() ?? '',
        system: row.SYSTEM_TYPE_ETXT === 'Not Entered' ? 'Other' : row.SYSTEM_TYPE_ETXT,
        kind: row.NOTIFICATION_TYPE_ETXT.startsWith('Safety') ? 'safety' : 'compliance',
        ...(units > 0 ? { units } : {}),
        ...(maker ? { maker } : {}),
        summary: plainNotice(row.COMMENT_ETXT ?? ''),
      };
    }
  }
  console.log(
    `Transport Canada: ${rows} rows of other vehicles kept, ${carRows} left to the car pages`,
  );
  console.log(`  Left as cars: ${top(leftAsCars, 15)}`);

  // NHTSA's owner complaints, by its make, model and year, matched on the names above.
  const complaintsPath = join(folder, 'nhtsa-complaints.json');
  if (existsSync(complaintsPath)) complaints(complaintsPath, kinds, cars);

  const out: VehiclesFile = {
    source: 'https://open.canada.ca/data/en/dataset/1ec92326-47ef-4110-b7ca-959fab03f96d',
    complaintsSource: 'https://static.nhtsa.gov/odi/ffdd/cmpl/FLAT_CMPL.zip',
    builtAt: new Date().toISOString(),
    recalls: {},
    kinds: {},
  };
  const used = new Set<string>();
  const newestFirst = (a: string, b: string) =>
    (recalls[b]?.date ?? '').localeCompare(recalls[a]?.date ?? '') || b.localeCompare(a);

  for (const { slug: kind } of VEHICLE_KINDS) {
    const makes = kinds.get(kind);
    if (!makes) continue;
    const makeRecords: VehicleMakeRecord[] = [];
    const makeSlugs = new Set<string>();
    for (const makeBuild of makes.values()) {
      const written = mostWritten(makeBuild.names);
      const name = MAKE_NAMES[makeBuild.key] ?? prettyMake(written);
      let slug = vehicleSlug(name);
      while (makeSlugs.has(slug)) slug = `${slug}-${makeBuild.key.toLowerCase()}`;
      makeSlugs.add(slug);
      const models: VehicleModelRecord[] = [];
      for (const model of makeBuild.models.values()) {
        const written = mostWritten(model.bases);
        // A recall filed under the make's name alone ("AIRSTREAM" for an
        // Airstream) names no model.
        const unnamed = [...makeBuild.names.keys()].some(
          (make) => compactKey(make) === compactKey(written),
        );
        const base = unnamed
          ? UNNAMED_MODEL
          : (MODEL_NAMES[compactKey(written)] ?? prettyName(written));
        const codes = [...model.codes].sort((a, b) => b[1] - a[1]).map(([code]) => code);
        // One code says which model it is: "Street Glide (FLHX)". Several
        // ("Electra Glide": FL, FLH) are listed apart.
        const name = codes.length === 1 ? `${base} (${prettyName(codes[0])})` : base;
        const numbers = [...model.recalls.keys()].sort(newestFirst);
        for (const number of numbers) used.add(number);
        const complaintsByYear = Object.fromEntries(
          [...model.complaints]
            .sort((a, b) => a[0] - b[0])
            .map(([year, summary]) => [
              String(year),
              {
                ...summary,
                parts: summary.parts
                  .filter(([part]) => !/^UNKNOWN/.test(part))
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, COMPLAINT_PARTS),
              },
            ]),
        );
        models.push({
          name,
          slug: (unnamed ? vehicleSlug(written) : vehicleSlug(base)) || vehicleSlug(model.key),
          ...(codes.length > 1 ? { aka: codes.map(prettyName) } : {}),
          recalls: numbers.map((number) => {
            const entry = model.recalls.get(number)!;
            return {
              number,
              years: [...entry.years].sort((a, b) => a - b),
              ...(entry.sizes.size ? { sizes: [...entry.sizes].sort() } : {}),
            };
          }),
          ...(model.complaints.size ? { complaints: complaintsByYear } : {}),
          ...(model.filedAs.size ? { filedAs: [...model.filedAs].sort() } : {}),
        });
      }
      models.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
      makeRecords.push({ name, slug, models });
    }
    makeRecords.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    out.kinds[kind] = makeRecords;
    const modelCount = makeRecords.reduce((n, m) => n + m.models.length, 0);
    const recallCount = new Set(
      makeRecords.flatMap((m) => m.models.flatMap((model) => model.recalls.map((r) => r.number))),
    ).size;
    const complained = makeRecords.reduce(
      (n, m) =>
        n +
        m.models.reduce(
          (k, model) =>
            k +
            Object.values(model.complaints ?? {}).reduce((sum, year) => sum + year.complaints, 0),
          0,
        ),
      0,
    );
    console.log(
      `  ${kind}: ${makeRecords.length} makes, ${modelCount} models, ${recallCount} recalls, ${complained} complaints`,
    );
  }

  let newest = '';
  for (const number of [...used].sort()) {
    out.recalls[number] = recalls[number];
    if (recalls[number].date > newest) newest = recalls[number].date;
  }
  if (newest) out.newest = newest;
  const body = JSON.stringify(out);
  writeFileSync(join(DATA, 'vehicles.json'), body);
  console.log(
    `Done: other vehicles, ${Object.keys(out.recalls).length} recalls, newest ${newest}, ${(body.length / 1e6).toFixed(1)} MB`,
  );
}

/**
 * NHTSA's owner complaints for the models above. Its names match one of a
 * model's (its name, with or without the maker's code: "FLHX" is the Street
 * Glide); failing that, the name less a word or two at its end
 * ("MULTISTRADA 1200 ABS" is a Multistrada 1200). A name the site's car
 * pages take is theirs.
 */
function complaints(
  path: string,
  kinds: Map<VehicleKindSlug, Map<string, MakeBuild>>,
  cars: ReturnType<typeof govModelIndex>,
): void {
  const { counts } = JSON.parse(readFileSync(path, 'utf8')) as {
    counts: Record<string, Omit<VehicleComplaintYear, 'parts'> & { parts: Record<string, number> }>;
  };
  // Each make's models, across the kinds NHTSA's complaints are matched for.
  const byMake = new Map<string, ModelBuild[]>();
  for (const { slug, complaints: matched } of VEHICLE_KINDS) {
    if (!matched) continue;
    for (const make of kinds.get(slug)?.values() ?? []) {
      const list = byMake.get(make.key) ?? [];
      list.push(...make.models.values());
      byMake.set(make.key, list);
    }
  }
  let total = 0;
  let matchedCount = 0;
  const unmatched = new Map<string, number>();
  for (const [key, count] of Object.entries(counts)) {
    const [make, model, yearText] = key.split('|');
    const year = Number(yearText);
    if (!model || cars.match(make, model, year)) continue;
    // NHTSA files a Ram before 2011 under Dodge ("RAM 2500"); Transport Canada, under Ram.
    const asRam = makeKey(make) === 'DODGE' && /^RAM\b/i.test(model.trim());
    const models = [
      ...(byMake.get(makeKey(make)) ?? []),
      ...(asRam ? (byMake.get('RAM') ?? []) : []),
    ];
    if (!models.length) continue;
    total += count.complaints;
    const family = heavyDutyFamily(make, model);
    const ramFamily = asRam ? heavyDutyFamily('RAM', model) : null;
    let found = [family, ramFamily].flatMap((name) =>
      name ? models.filter((m) => m.keys.has(compactKey(name))) : [],
    );
    // Less a trim word or two at the end: "ABS", "LE", "DARK HORSE". Never a
    // number, which names another model: a Ram 1500 is not a Ram.
    const words = model.trim().split(/\s+/);
    for (let drop = 0; drop <= 2 && !found.length && words.length - drop >= 1; drop++) {
      if (drop > 0 && !/^[A-Z]+$/i.test(words[words.length - drop])) break;
      const name = compactKey(words.slice(0, words.length - drop).join(' '));
      if (name.length < 3 || name === makeKey(make)) break;
      found = models.filter((m) => m.keys.has(name));
    }
    if (!found.length) {
      unmatched.set(
        `${make} ${model}`,
        (unmatched.get(`${make} ${model}`) ?? 0) + count.complaints,
      );
      continue;
    }
    // Two models of one make by the same name (an ATV and a side-by-side):
    // the one with a recall that year, else the one with the most.
    const target =
      found.find((m) => [...m.recalls.values()].some((r) => r.years.has(year))) ??
      found.sort((a, b) => b.recalls.size - a.recalls.size)[0];
    matchedCount += count.complaints;
    const summary = target.complaints.get(year) ?? {
      complaints: 0,
      crashes: 0,
      fires: 0,
      injuries: 0,
      deaths: 0,
      parts: [],
    };
    summary.complaints += count.complaints;
    summary.crashes += count.crashes;
    summary.fires += count.fires;
    summary.injuries += count.injuries;
    summary.deaths += count.deaths;
    const parts = new Map(summary.parts);
    for (const [part, n] of Object.entries(count.parts))
      parts.set(part, (parts.get(part) ?? 0) + n);
    summary.parts = [...parts];
    target.complaints.set(year, summary);
    target.filedAs.add(model.trim());
  }
  console.log(
    `NHTSA complaints: ${matchedCount} of ${total} for these makes matched (${total ? ((100 * matchedCount) / total).toFixed(1) : 0}%)`,
  );
  console.log(`  Most often unmatched: ${top(unmatched)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
