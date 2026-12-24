import type { Car } from '../types/car.types.js';
import { isFuelCellVehicle } from './fuel-cell-detection.js';
import { inferEffectiveFuelType, isLikelyMisclassifiedPhev } from './fuel-type-inference.js';
import { unvaluedReason } from './unvalued.js';
import { engineLayout } from './engine-layout.js';
import { estimateMarketValue } from './ownership-economics.js';
import { applyVehicleTaxonomy } from './vehicle-taxonomy-apply.js';
import { deriveVariant } from './performance-trims.js';
import { parseEpaTransmissionSpeeds } from '../shared/vehicle-labels.js';

export { isFuelCellVehicle } from './fuel-cell-detection.js';

function applyFuelTypeCorrection(car: Car): Car {
  const corrected = inferEffectiveFuelType(car);
  if (corrected === car.engine.fuelType) return car;

  return {
    ...car,
    engine: { ...car.engine, fuelType: corrected },
    provenance: {
      ...car.provenance,
      'engine.fuelType': 'estimated',
    },
  };
}

function applyMarketValue(normalized: Car): Car {
  // No price for a collector car or one never sold to the public: listings,
  // sorting and the value chart would otherwise show a depreciation figure
  // an order of magnitude off, or a price nobody can pay.
  if (unvaluedReason(normalized)) {
    const { price: _price, ...car } = normalized;
    const { 'price.msrp': _source, ...provenance } = normalized.provenance;
    return { ...car, provenance };
  }
  if (normalized.price?.isEstimated === false && (normalized.price?.msrp ?? 0) > 0) {
    return normalized;
  }

  const market = estimateMarketValue(normalized);
  return {
    ...normalized,
    price: {
      msrp: market.mid,
      min: market.low,
      max: market.high,
      isEstimated: true,
      confidence: market.confidence,
      confidenceLabel: market.confidenceLabel,
      ...(market.atLeast ? { atLeast: true } : {}),
    },
    provenance: {
      ...normalized.provenance,
      'price.msrp': 'estimated',
    },
  };
}

/**
 * EPA stores `displ = 0` for some battery-electric rows (e.g. Mitsubishi
 * i-MiEV). Zero is not "unknown", it is a claim — a 0.0 L engine — and any
 * consumer that does not special-case EVs will print it. An engineless
 * vehicle's displacement is absent, not zero.
 */
/**
 * EPA's "AV" and "AV-S7" codes are continuously variable transmissions, the
 * number being the stepped modes a select shift simulates. The import read
 * only "variable gear ratios" as a CVT, so 938 Civics, Legacys, Elantras and
 * Toyota hybrids were "7-Speed", "8-Speed" or "1-Speed Automatic".
 */
export const EPA_CVT_CODE = /\(AV(?:-S\d+)?\)/i;

function readCvtCode(car: Car): Car {
  const t = car.transmission;
  if (!t || t.type === 'cvt' || !EPA_CVT_CODE.test(t.description ?? '')) return car;
  return { ...car, transmission: { ...t, type: 'cvt' } };
}

function dropPhantomDisplacement(car: Car): Car {
  const { fuelType, displacement } = car.engine;
  if (displacement !== 0) return car;
  if (fuelType !== 'electric' && fuelType !== 'hydrogen') return car;
  const { displacement: _dropped, ...engine } = car.engine;
  return { ...car, engine };
}

/**
 * All-wheel drive EPA recorded as two-wheel drive against the car's own name
 * and size class: a 2011 ML350 and R350 "4matic", a 2014 Range Rover Sport.
 */
const AWD_NAME = /\b(?:awd|4wd|4x4|4matic|xdrive|quattro|4motion|all4)\b/i;
const TWO_WD_NAME = /\b(?:fwd|rwd|2wd|sdrive|4x2)\b/i;

function correctDriveType(car: Car): Car {
  if (car.driveType !== 'FWD' && car.driveType !== 'RWD') return car;
  const alwaysDriven =
    car.make === 'Land Rover' ||
    (car.make === 'BMW' && /^x5\b/i.test(car.model) && car.year <= 2006);
  const named = AWD_NAME.test(car.model) && !TWO_WD_NAME.test(car.model);
  if (!alwaysDriven && !named) return car;
  return {
    ...car,
    driveType: car.make === 'Land Rover' ? '4WD' : 'AWD',
    provenance: { ...car.provenance, driveType: 'estimated' },
  };
}

/**
 * The gear count from EPA's code where the importer left it out: it read
 * "6-spd" but not "(S8)" or "(AM7)", so a 2023 F-150 Tremor listed once
 * without its ten speeds and once with them stood apart from its twin.
 */
function fillGearCount(car: Car): Car {
  const gearbox = car.transmission;
  if (!gearbox || gearbox.speeds != null) return car;
  const speeds = parseEpaTransmissionSpeeds(undefined, gearbox.description);
  return speeds ? { ...car, transmission: { ...gearbox, speeds } } : car;
}

/**
 * One spelling per make, the one most listings use. EPA filed a 2026 MINI as
 * "Mini", which listed it as a make of its own.
 */
/** Makes EPA capitalizes otherwise than the maker does: "Vinfast" is VinFast. */
const MAKE_CASE: Record<string, string> = { vinfast: 'VinFast' };

export function unifyMakeSpelling<T extends { make: string }>(cars: T[]): T[] {
  const spellings = new Map<string, Map<string, number>>();
  for (const car of cars) {
    const key = car.make.toLowerCase();
    const counts = spellings.get(key) ?? new Map<string, number>();
    counts.set(car.make, (counts.get(car.make) ?? 0) + 1);
    spellings.set(key, counts);
  }
  const canonical = new Map(
    [...spellings].map(([key, counts]) => [key, [...counts].sort((a, b) => b[1] - a[1])[0][0]]),
  );
  return cars.map((car) => {
    const make =
      MAKE_CASE[car.make.toLowerCase()] ?? canonical.get(car.make.toLowerCase()) ?? car.make;
    return make === car.make ? car : { ...car, make };
  });
}

/**
 * One spelling per model name where EPA's capitalization drifted between
 * adjacent years: a 2009 "370z" beside the 2010-20 "370Z", a 2024
 * "GranTurismo" before the 2025 "Granturismo". The spelling most listings use
 * wins; on a tie, one not in capitals, then the latest year's. Spellings years
 * apart are separate cars and keep theirs: the 2002-09 TrailBlazer and the
 * 2021 Trailblazer.
 */
export function unifyModelSpelling<T extends { make: string; model: string; year: number }>(
  cars: T[],
): T[] {
  type Spelling = { count: number; min: number; max: number };
  const groups = new Map<string, Map<string, Spelling>>();
  for (const car of cars) {
    const key = `${car.make}|${car.model.toLowerCase()}`;
    const spellings = groups.get(key) ?? new Map<string, Spelling>();
    const s = spellings.get(car.model) ?? { count: 0, min: car.year, max: car.year };
    spellings.set(car.model, {
      count: s.count + 1,
      min: Math.min(s.min, car.year),
      max: Math.max(s.max, car.year),
    });
    groups.set(key, spellings);
  }
  const rename = new Map<string, string>();
  for (const spellings of groups.values()) {
    if (spellings.size < 2) continue;
    const shouts = (spelling: string) => (/[a-z]/.test(spelling) ? 0 : 1);
    const [winner, top] = [...spellings].sort(
      (a, b) => b[1].count - a[1].count || shouts(a[0]) - shouts(b[0]) || b[1].max - a[1].max,
    )[0];
    for (const [spelling, span] of spellings) {
      const adjoins = span.min <= top.max + 1 && span.max >= top.min - 1;
      if (spelling !== winner && adjoins) rename.set(spelling, winner);
    }
  }
  return cars.map((car) => {
    const model = rename.get(car.model);
    return model ? { ...car, model } : car;
  });
}

/**
 * Cylinder counts EPA mistyped, found where a model's count disagrees with
 * every other year of the same engine: the 2025 M340i, M440i and X3 M50i list
 * their 3.0-litre straight six as a four (which also kept their horsepower
 * from being filled from other years), the 2025 Panamera E-Hybrids their 2.9
 * V6 as an eight, a 2019 S560e its V6 as a four, a 2007 Sebring its 3.5 V6 as
 * a four and a 2000 LX 470 its V8 as a six. A generic rule cannot tell these
 * from Porsche's real 3.0-litre four in the 968.
 */
const CYLINDER_FIXES: Array<{
  make: string;
  model: RegExp;
  years: [number, number];
  litres: number;
  cylinders: number;
}> = [
  {
    make: 'BMW',
    model: /^(?:M340i|M440i|X3 M50i)\b/,
    years: [2025, 2025],
    litres: 3,
    cylinders: 6,
  },
  {
    make: 'Porsche',
    model: /^Panamera 4S? e-hybrid\b/i,
    years: [2025, 2025],
    litres: 2.9,
    cylinders: 6,
  },
  { make: 'Mercedes-Benz', model: /^S560e\b/, years: [2019, 2019], litres: 3, cylinders: 6 },
  { make: 'Chrysler', model: /^Sebring\b/, years: [2007, 2007], litres: 3.5, cylinders: 6 },
  { make: 'Lexus', model: /^LX 470\b/, years: [2000, 2000], litres: 4.7, cylinders: 8 },
];

export function correctCylinderCount(car: Car): Car {
  const fix = CYLINDER_FIXES.find(
    (f) =>
      f.make === car.make &&
      f.model.test(car.model) &&
      car.year >= f.years[0] &&
      car.year <= f.years[1] &&
      car.engine.displacement === f.litres,
  );
  if (!fix || car.engine.cylinders === fix.cylinders) return car;
  return {
    ...car,
    engine: { ...car.engine, cylinders: fix.cylinders },
    provenance: { ...car.provenance, 'engine.cylinders': 'curated' },
  };
}

/** Grams of CO₂ a gallon of each fuel gives off burnt (EPA). */
const CO2_PER_GALLON = { gasoline: 8_887, diesel: 10_180 } as const;
/** How far over what its MPG allows a CO₂ figure may run: EPA's own rounding stays well inside. */
export const CO2_MOST = 1.15;

/**
 * EPA's tailpipe CO₂ against the car's own combined MPG, as a share of what
 * a gallon of its fuel emits over the miles it goes: 1 where they agree. None
 * where the car burns neither gasoline nor diesel, or a figure is missing.
 */
export function co2AgainstMpg(car: Car): number | undefined {
  const fuel = car.engine?.fuelType;
  const co2 = car.epa?.co2;
  const mpg = car.fuelEconomy?.combined;
  if ((fuel !== 'gasoline' && fuel !== 'diesel') || !co2 || co2 <= 0 || !mpg) return undefined;
  return (co2 * mpg) / CO2_PER_GALLON[fuel];
}

/**
 * A CO₂ figure the car's own MPG makes impossible is left out, not shown:
 * EPA lists the 2013 Mazda5 at 456 g/mi and 24 MPG, 1.23 times what
 * gasoline gives off.
 */
export function dropImpossibleCo2(car: Car): Car {
  const share = co2AgainstMpg(car);
  if (share == null || share <= CO2_MOST || !car.epa) return car;
  const { co2: _impossible, ...epa } = car.epa;
  return { ...car, epa };
}

export function normalizeCarRecord(car: Car): Car {
  let normalized = fillGearCount(correctDriveType(correctCylinderCount(car)));

  if (isFuelCellVehicle(normalized)) {
    normalized = {
      ...normalized,
      engine: { ...normalized.engine, fuelType: 'hydrogen' },
      provenance: {
        ...normalized.provenance,
        'engine.fuelType': 'estimated',
      },
    };
  }

  if (
    isLikelyMisclassifiedPhev(normalized) ||
    inferEffectiveFuelType(normalized) !== normalized.engine.fuelType
  ) {
    normalized = applyFuelTypeCorrection(normalized);
  }

  // After the fuel corrections: a 48 V mild hybrid marks the newer straight sixes.
  const layout = engineLayout(normalized);
  if (layout !== normalized.engine.configuration) {
    const { configuration: _guess, ...engine } = normalized.engine;
    normalized = { ...normalized, engine: layout ? { ...engine, configuration: layout } : engine };
  }

  // Before the taxonomy, which reads the trim to place the car in a segment.
  const variant = deriveVariant(normalized);
  if (variant && normalized.variant !== variant) {
    normalized = {
      ...normalized,
      variant,
      provenance: { ...normalized.provenance, variant: 'estimated' },
    };
  }

  normalized = applyVehicleTaxonomy(normalized);
  normalized = dropPhantomDisplacement(normalized);
  // After the fuel corrections, which say what the car burns.
  normalized = dropImpossibleCo2(normalized);
  normalized = readCvtCode(normalized);

  return applyMarketValue(normalized);
}

export function efficiencyLabel(car: Car): 'MPG' | 'MPGe' {
  const ft = inferEffectiveFuelType(car);
  if (ft === 'electric' || ft === 'hydrogen') return 'MPGe';
  return 'MPG';
}
