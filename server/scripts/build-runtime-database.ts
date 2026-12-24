/**
 * Pre-build enriched+normalized cars for fast serverless cold starts.
 * Runtime loads cars-ready.json and skips per-request enrichCar/normalize.
 *
 * Usage: npm run build-runtime-db --workspace=server
 */
import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { resolveDataFile } from '../src/utils/data-paths.js';
import { packRuntimeDatabase } from '../src/services/runtime-db.js';
import { joinCars } from '../src/services/car.service.js';
import type { Car } from '../src/types/car.types.js';

interface CarDatabase {
  cars: Car[];
  lastUpdated: string;
  sources?: string[];
}

const started = Date.now();
const dbPath = resolveDataFile('cars.json');
if (!dbPath) {
  console.error('[build-runtime-db] cars.json not found');
  process.exit(1);
}

console.log(`[build-runtime-db] Reading ${dbPath}...`);
const db = JSON.parse(readFileSync(dbPath, 'utf-8')) as CarDatabase;
console.log(
  `[build-runtime-db] Enriching + normalizing ${db.cars.length.toLocaleString()} cars...`,
);

const { cars, report } = joinCars(db.cars);
const { horsepower: hp, ids } = report;
for (const [count, what] of [
  [hp.induction, 'borrowed from a non-turbo sibling'],
  [hp.shared, 'shared by two engines of one model'],
  [hp.yearOverYear, "out of line with the same engine's other years"],
  [hp.implausible, 'no engine of that size and induction makes'],
] as const) {
  if (count) console.log(`[build-runtime-db] Dropped ${count} horsepower rating(s) ${what}.`);
}
if (hp.corrected) {
  console.log(
    `[build-runtime-db] Set ${hp.corrected} horsepower rating(s) to the manufacturer's figure.`,
  );
}
if (hp.filled) {
  console.log(
    `[build-runtime-db] Filled ${hp.filled} horsepower rating(s) from the same engine in the same model (estimated).`,
  );
}

console.log(
  `[build-runtime-db] NHTSA: ${report.described.toLocaleString()} cars described by a test, ${report.rated.toLocaleString()} with an overall rating.`,
);
console.log(`[build-runtime-db] Transport Canada: ${report.sized.toLocaleString()} cars sized.`);
console.log(
  `[build-runtime-db] EPA twins: ${report.twins.toLocaleString()} listing(s) repeat another, and open by ID alone.`,
);
const photographed = cars.filter((car) => car.photo).length;
console.log(
  `[build-runtime-db] Photos (Wikimedia Commons) for ${photographed.toLocaleString()} of ${cars.length.toLocaleString()} cars.`,
);
if (ids.mergedDuplicates.length || ids.renamed.length) {
  console.log(
    `[build-runtime-db] ID collisions: merged ${ids.mergedDuplicates.length} duplicate listing(s), ` +
      `disambiguated ${ids.renamed.length} distinct vehicle(s).`,
  );
  for (const { from, to } of ids.renamed) console.log(`  ${from} -> ${to}`);
}
const out = packRuntimeDatabase(cars, {
  lastUpdated: db.lastUpdated,
  sources: db.sources?.length ? db.sources : ['epa'],
  builtAt: new Date().toISOString(),
});
console.log(
  `[build-runtime-db] Interned provenance: ${out.provenance.length} distinct maps across ${cars.length.toLocaleString()} cars.`,
);

const outPath = resolve(dbPath, '..', 'cars-ready.json');
const payload = JSON.stringify(out);
writeFileSync(outPath, payload);
const mb = (Buffer.byteLength(payload) / (1024 * 1024)).toFixed(1);
console.log(
  `[build-runtime-db] Wrote ${outPath} (${cars.length.toLocaleString()} cars, ${mb} MB) in ${((Date.now() - started) / 1000).toFixed(1)}s`,
);
