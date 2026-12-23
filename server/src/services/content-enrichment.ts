import { readFileSync } from 'fs';
import type { Car } from '../types/car.types.js';
import { resolveDataFile } from '../utils/data-paths.js';
import { estimateEvHorsepower } from '../utils/ev-power-estimates.js';
import { isPlausibleRatedHorsepower } from '../utils/horsepower-plausibility.js';
import { withCuratedMakerSpecs } from '../utils/curated-maker-specs.js';

/**
 * Load-time enrichment from offline companion files (no network calls):
 *   - epa-enrichment.json         keyed by epaId  → GHG score, 5-yr fuel savings,
 *     barrels/yr, PHEV dual-mode economy (fields not stored in cars.json).
 *   - horsepower-enrichment.json  keyed by epaId  → real EPA "Rated Horsepower"
 *     matched per engine config (cars.json itself has no HP — EPA fuel-economy
 *     data does not carry it). See scripts/build-horsepower-enrichment.ts.
 *
 * Regenerate with `npm run build-enrichment` (+ `npm run build-horsepower`).
 * NHTSA's star ratings are matched once the records are normalized
 * (utils/nhtsa-ratings.ts), by model line, body and drivetrain.
 */

interface EpaEnrichmentEntry {
  ghgScore?: number;
  fuelSavings5yrUsd?: number;
  barrelsPerYear?: number;
  phev?: {
    gasMpg?: number;
    electricMpge?: number;
    electricRangeMi?: number;
    chargeL2Hours?: number;
    blendedMpge?: number;
  };
  economy?: { combined?: number; city?: number; highway?: number };
  ev?: { kwhPer100Mi?: number; rangeMi?: number };
  charge120Hours?: number;
  charge240Hours?: number;
  /** Cubic feet, [passenger, luggage], by the body EPA measured. */
  volumes?: Partial<Record<VolumeBody, [number, number]>>;
  /** EPA rates it on premium gasoline. */
  premium?: true;
}

type VolumeBody = 'twoDoor' | 'fourDoor' | 'hatch';

/**
 * EPA's interior volumes for the car's own body: one listing can cover a
 * Civic coupe (12 cu ft trunk) and sedan (15). A body EPA did not measure
 * takes the only figures there are, or none.
 */
export function volumesFor(
  bodyStyle: Car['bodyStyle'],
  volumes: EpaEnrichmentEntry['volumes'],
): { passengerVolumeCuFt?: number; luggageVolumeCuFt?: number } {
  if (!volumes) return {};
  const order: Record<string, VolumeBody[]> = {
    coupe: ['twoDoor'],
    convertible: ['twoDoor'],
    sedan: ['fourDoor'],
    hatchback: ['hatch', 'fourDoor'],
    wagon: ['fourDoor', 'hatch'],
  };
  const measured = Object.keys(volumes) as VolumeBody[];
  const body =
    (order[bodyStyle] ?? []).find((b) => volumes[b]) ??
    (measured.length === 1 ? measured[0] : undefined);
  const pair = body ? volumes[body] : undefined;
  if (!pair) return {};
  const [passenger, luggage] = pair;
  return {
    ...(passenger > 0 ? { passengerVolumeCuFt: passenger } : {}),
    ...(luggage > 0 ? { luggageVolumeCuFt: luggage } : {}),
  };
}

function loadJson<T>(fileName: string): T | null {
  const path = resolveDataFile(fileName);
  if (!path) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as T;
  } catch (err) {
    console.warn(`[content-enrichment] Failed to parse ${path}:`, (err as Error).message);
    return null;
  }
}

let epaEnrichment: Record<string, EpaEnrichmentEntry> = {};
let horsepower: Record<string, number> = {};
let loaded = false;

function ensureLoaded(): void {
  if (loaded) return;
  epaEnrichment = loadJson<Record<string, EpaEnrichmentEntry>>('epa-enrichment.json') ?? {};
  horsepower = loadJson<Record<string, number>>('horsepower-enrichment.json') ?? {};
  loaded = true;
  console.log(
    `[content-enrichment] Loaded ${Object.keys(epaEnrichment).length} EPA + ${Object.keys(horsepower).length} horsepower entries.`,
  );
}

/** Attach EPA's extra figures and rated horsepower to a record. Returns a new object when changed. */
export function enrichCar(car: Car): Car {
  ensureLoaded();

  const epaEntry = car.epaId != null ? epaEnrichment[String(car.epaId)] : undefined;
  const hp = car.epaId != null ? horsepower[String(car.epaId)] : undefined;
  const evHpCandidate = estimateEvHorsepower(car);

  if (!epaEntry && hp == null && evHpCandidate == null) return car;

  const next: Car = { ...car };

  if (epaEntry) {
    next.epa = {
      ...(car.epa ?? {}),
      ...(epaEntry.ghgScore != null ? { ghgScore: epaEntry.ghgScore } : {}),
      ...(epaEntry.fuelSavings5yrUsd != null
        ? { fuelSavings5yrUsd: epaEntry.fuelSavings5yrUsd }
        : {}),
      ...(epaEntry.barrelsPerYear != null ? { barrelsPerYear: epaEntry.barrelsPerYear } : {}),
      ...(epaEntry.phev ? { phev: epaEntry.phev } : {}),
      ...volumesFor(car.bodyStyle, epaEntry.volumes),
      ...(epaEntry.premium ? { premiumFuel: true } : {}),
    };

    // EV/PHEV economy correction: cars.json stored EPA's electricity-consumption
    // figure (kWh/100mi) in the `combined` MPG slot. Replace with authoritative
    // EPA headline economy (EV → MPGe, PHEV → gas-mode MPG) and real EV kWh/range.
    if (epaEntry.economy) {
      next.fuelEconomy = {
        combined: epaEntry.economy.combined ?? car.fuelEconomy.combined,
        city: epaEntry.economy.city ?? car.fuelEconomy.city,
        highway: epaEntry.economy.highway ?? car.fuelEconomy.highway,
      };
    }
    if (epaEntry.ev) {
      next.epa = {
        ...next.epa,
        ...(epaEntry.ev.kwhPer100Mi != null ? { kWhPer100Mi: epaEntry.ev.kwhPer100Mi } : {}),
        ...(epaEntry.ev.rangeMi != null ? { rangeMiles: epaEntry.ev.rangeMi } : {}),
      };
    }
    if (epaEntry.charge120Hours != null) {
      next.epa = { ...next.epa, charge120Hours: epaEntry.charge120Hours };
    }
    if (epaEntry.charge240Hours != null) {
      next.epa = { ...next.epa, charge240Hours: epaEntry.charge240Hours };
    }
  }

  // EPA Test Car List "Rated Horsepower" — a separate EPA dataset from FuelEconomy.gov.
  // Provenance 'curated' keeps the FuelEconomy.gov "EPA" badge off this field (see ProvenanceChip).
  if (
    hp != null &&
    car.engine.horsepower == null &&
    isPlausibleRatedHorsepower(hp, car.engine.displacement, car.engine.fuelType)
  ) {
    next.engine = { ...next.engine, horsepower: hp };
    next.provenance = { ...next.provenance, 'engine.horsepower': 'curated' };
  }

  const evHp = estimateEvHorsepower(next);
  if (evHp != null && next.engine.horsepower == null) {
    next.engine = { ...next.engine, horsepower: evHp, horsepowerBasis: 'manufacturer' };
    next.provenance = { ...next.provenance, 'engine.horsepower': 'estimated' };
  }

  // Maker torque, seats and towing: matched by model family and engine, not
  // EPA id. Applied last so a curated horsepower above stays the EPA figure.
  return withCuratedMakerSpecs(next);
}
