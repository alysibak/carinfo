/**
 * Build the vehicle database, data/cars.json, from EPA's FuelEconomy.gov file.
 *
 * Usage:
 *   tsx scripts/build-verified-database.ts [--limit=N] [--offline]
 *
 * Downloads EPA's current vehicles.csv; --offline reads the copy an earlier
 * run saved in data/raw/ instead.
 *
 * The file it writes holds EPA's cars alone: run import-nrcan after it for the
 * Canadian ones. Crash ratings, sizes and photos are matched to the cars when
 * the site's own copy is built (scripts/build-runtime-database.ts).
 */

import { createReadStream, existsSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse';
import type { Car, Provenance, ProvenanceSource } from '../src/types/car.types.js';
import { estimatePriceMsrp } from '../src/utils/ownership-economics.js';
import { ensureUniqueIds } from '../src/utils/unique-ids.js';
import {
  completenessScore,
  configurationKey,
  type EpaRow,
  mapEpaRow,
  MIN_MODEL_YEAR,
  maxModelYear,
  variantCarId,
} from './lib/epa-row.js';
import { downloadEpaCsv } from './lib/epa-csv.js';

const __scriptDir = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(__scriptDir, '..', 'data');
const RAW_DIR = join(DATA_DIR, 'raw');
const CSV_PATH = join(RAW_DIR, 'vehicles.csv');
const OUTPUT_PATH = join(DATA_DIR, 'cars.json');
/** Optional MSRP overrides keyed by car id. File is not required; missing is a no-op. */
const MANUAL_PRICES_PATH = join(DATA_DIR, 'manual-prices.json');

const args = process.argv.slice(2);
const offline = args.includes('--offline');
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? parseInt(limitArg.split('=')[1], 10) : undefined;

function setProv(provenance: Provenance, field: string, source: ProvenanceSource): void {
  provenance[field] = source;
}

async function epaCsv(): Promise<string> {
  if (!offline) return downloadEpaCsv(RAW_DIR);
  if (!existsSync(CSV_PATH)) throw new Error(`--offline, but ${CSV_PATH} is missing`);
  console.log(
    `Reading the saved ${CSV_PATH} (--offline): it lacks any car EPA added after it was saved`,
  );
  return CSV_PATH;
}

async function parseEpaCsv(csvPath: string): Promise<EpaRow[]> {
  return new Promise((resolvePromise, reject) => {
    const rows: EpaRow[] = [];
    createReadStream(csvPath)
      .pipe(parse({ columns: true, skip_empty_lines: true, relax_column_count: true }))
      .on('data', (row: EpaRow) => rows.push(row))
      .on('end', () => resolvePromise(rows))
      .on('error', reject);
  });
}

function applyPricing(cars: Car[]): void {
  let manual: Record<string, number> = {};
  if (existsSync(MANUAL_PRICES_PATH)) {
    manual = JSON.parse(readFileSync(MANUAL_PRICES_PATH, 'utf-8'));
  }

  for (const car of cars) {
    const manualPrice = manual[car.id];
    if (manualPrice) {
      car.price = { msrp: manualPrice, isEstimated: false };
      setProv(car.provenance, 'price.msrp', 'curated');
      continue;
    }

    const msrp = estimatePriceMsrp(car);
    car.price = {
      msrp,
      min: Math.round(msrp * 0.9),
      max: Math.round(msrp * 1.1),
      isEstimated: true,
    };
    setProv(car.provenance, 'price.msrp', 'estimated');
  }
}

/**
 * One listing per configuration a shopper can tell apart (configurationKey:
 * engine, aspiration, fuel, drive, transmission). The importer used to key on
 * model, year and transmission alone, so a second engine with the same
 * gearbox was dropped: the Mustang GT beside the EcoBoost, the Civic Type R
 * beside the 1.5T, about 6,600 listings in all.
 *
 * Within each make-model-year-trim ID, the row the old rule kept (the first
 * most complete) keeps the plain ID, so existing links and saved garages
 * still resolve. Other configurations get EPA's row ID appended.
 */
function selectListings(entries: { row: EpaRow; car: Car }[]): Car[] {
  const byId = new Map<string, { row: EpaRow; car: Car }[]>();
  for (const entry of entries) {
    const group = byId.get(entry.car.id);
    if (group) group.push(entry);
    else byId.set(entry.car.id, [entry]);
  }

  const listings: Car[] = [];
  for (const group of byId.values()) {
    let primary = group[0];
    for (const entry of group) {
      if (completenessScore(entry.car) > completenessScore(primary.car)) primary = entry;
    }
    listings.push(primary.car);
    const seen = new Set([configurationKey(primary.row)]);
    for (const entry of group) {
      const key = configurationKey(entry.row);
      if (seen.has(key)) continue; // an emissions or test variant of one already listed
      seen.add(key);
      listings.push({ ...entry.car, id: variantCarId(entry.row) });
    }
  }
  return listings;
}

function reportCoverage(cars: Car[]): void {
  const provenanceCounts: Record<ProvenanceSource, number> = {
    epa: 0,
    nrcan: 0,
    nhtsa: 0,
    estimated: 0,
    curated: 0,
  };

  let withPrice = 0;
  let estimatedPrice = 0;

  let withEpaMpg = 0;
  let withCountry = 0;

  for (const car of cars) {
    if (car.price?.msrp) withPrice++;
    if (car.price?.isEstimated) estimatedPrice++;
    if (car.fuelEconomy.combined) withEpaMpg++;
    if (car.countryOfOrigin) withCountry++;
    const sources = new Set(Object.values(car.provenance));
    for (const source of sources) {
      provenanceCounts[source]++;
    }
  }

  if (cars.length === 0) {
    console.log('\n=== Build Summary ===\nNo records produced.');
    return;
  }

  console.log('\n=== Build Summary ===');
  console.log(`Total records: ${cars.length}`);
  console.log(`With EPA MPG: ${withEpaMpg} (${((withEpaMpg / cars.length) * 100).toFixed(1)}%)`);
  console.log(
    `With country (estimated): ${withCountry} (${((withCountry / cars.length) * 100).toFixed(1)}%)`,
  );
  console.log(`With price: ${withPrice} (${((withPrice / cars.length) * 100).toFixed(1)}%)`);
  console.log(`Estimated prices: ${estimatedPrice}`);
  console.log('Cars with at least one source tag:', provenanceCounts);
  console.log(
    `Year range: ${Math.min(...cars.map((c) => c.year))}–${Math.max(...cars.map((c) => c.year))}`,
  );
  console.log(`Makes: ${new Set(cars.map((c) => c.make)).size}`);
}

async function main(): Promise<void> {
  console.log('Building verified database from EPA data...');
  const rows = await parseEpaCsv(await epaCsv());
  console.log(`Parsed ${rows.length} EPA rows`);

  const entries: { row: EpaRow; car: Car }[] = [];
  for (const row of rows) {
    const car = mapEpaRow(row);
    if (car) entries.push({ row, car });
    if (limit && entries.length >= limit) break;
  }

  console.log(`Mapped ${entries.length} passenger vehicles (${MIN_MODEL_YEAR}–${maxModelYear()})`);
  let cars = selectListings(entries);
  // A safety net: listings are grouped by slugified ID, so none should share one.
  cars = ensureUniqueIds(cars).cars;
  console.log(`After deduplication: ${cars.length}`);

  applyPricing(cars);

  const output = {
    cars,
    lastUpdated: new Date().toISOString(),
    sources: ['epa'],
  };

  writeFileSync(OUTPUT_PATH, JSON.stringify(output));
  reportCoverage(cars);
  console.log(`\nWrote ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
