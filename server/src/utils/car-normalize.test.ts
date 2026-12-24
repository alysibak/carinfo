import { describe, expect, it } from 'vitest';
import { enrichCar } from '../services/content-enrichment.js';
import {
  correctCylinderCount,
  dropImpossibleCo2,
  normalizeCarRecord,
  unifyMakeSpelling,
  unifyModelSpelling,
} from '../utils/car-normalize.js';
import type { Car } from '../types/car.types.js';
import { findCar } from '../__tests__/helpers/loadCars.js';

const CAYENNE_ID = 'porsche-cayenne-e-hybrid-2019-cayenne-automatic-s8';

/** The electric label older pipeline runs gave plug-in hybrids (cars.json now matches EPA). */
const staleCayenne = (): Car => {
  const car = findCar((c) => c.id === CAYENNE_ID);
  expect(car).toBeDefined();
  return { ...car!, engine: { ...car!.engine, fuelType: 'electric' } };
};

describe('car-normalize', () => {
  it('applies PHEV fuel correction with estimated provenance', () => {
    const normalized = normalizeCarRecord(staleCayenne());
    expect(normalized.engine.fuelType).toBe('plug-in hybrid');
    expect(normalized.provenance?.['engine.fuelType']).toBe('estimated');
  });

  it('keeps EPA-sourced provenance when the stored fuel type needs no correction', () => {
    const raw = findCar((c) => c.id === CAYENNE_ID);
    const normalized = normalizeCarRecord(raw!);
    expect(normalized.engine.fuelType).toBe('plug-in hybrid');
    expect(normalized.provenance?.['engine.fuelType']).toBe('epa');
  });

  it('leaves confirmed BEV fuel type unchanged after normalize', () => {
    const raw = findCar(
      (c) => c.make === 'Tesla' && c.model.includes('Model 3 Long Range') && c.year === 2022,
    );
    expect(raw).toBeDefined();

    const normalized = normalizeCarRecord(raw!);
    expect(normalized.engine.fuelType).toBe('electric');
  });

  it('runs enrich then normalize on mislabeled PHEV without error', () => {
    const pipeline = normalizeCarRecord(enrichCar(staleCayenne()));
    expect(pipeline.engine.fuelType).toBe('plug-in hybrid');
    expect(pipeline.price?.isEstimated).toBe(true);
    expect(pipeline.price?.msrp).toBeGreaterThan(0);
    expect(pipeline.price?.confidence).toBeTruthy();
  });

  it('trusts an all-wheel-drive name over a two-wheel-drive record', () => {
    // EPA recorded the 2011 ML350 4matic as rear-wheel drive.
    const ml = findCar((c) => c.model === 'ML350 4matic' && c.year === 2011);
    expect(ml).toBeDefined();
    const normalized = normalizeCarRecord({ ...ml!, driveType: 'RWD' });
    expect(normalized.driveType).toBe('AWD');
    expect(normalized.provenance.driveType).toBe('estimated');
    // An sDrive BMW is rear-wheel drive whatever its size class says.
    const sDrive = findCar((c) => c.model === 'X3 sDrive30i' && c.year === 2019);
    expect(normalizeCarRecord(sDrive!).driveType).toBe('RWD');
  });

  it("reads EPA's AV-S codes as CVTs", () => {
    // "(AV-S7)" is a CVT with seven simulated steps: 938 cars showed as
    // "7-Speed Automatic", a 2021 Elantra as "1-Speed Automatic".
    const raw = findCar((c) => c.transmission?.description === 'Automatic (AV-S7)');
    expect(raw).toBeDefined();
    const stale = { ...raw!, transmission: { ...raw!.transmission, type: 'automatic' as const } };
    expect(normalizeCarRecord(stale).transmission.type).toBe('cvt');
    // A stepped automatic stays one.
    const stepped = findCar((c) => c.transmission?.description === 'Automatic (S8)');
    expect(normalizeCarRecord(stepped!).transmission.type).toBe('automatic');
  });

  it('reads the gear count from the codes the importer skipped', () => {
    // The 2023 F-150 Tremor's two listings: one without its ten speeds.
    const tremor = findCar((c) => c.id === 'ford-f150-pickup-tremor-4wd-2023-f150-automatic-s10');
    expect(tremor?.transmission.speeds).toBeUndefined();
    expect(normalizeCarRecord(tremor!).transmission.speeds).toBe(10);
    const automatedManual = (description: string) =>
      normalizeCarRecord({
        ...tremor!,
        transmission: { type: 'automatic', description },
      }).transmission.speeds;
    expect(automatedManual('Automatic (AM7)')).toBe(7);
    // A code with no gear count gets none.
    expect(automatedManual('Automatic (variable gear ratios)')).toBeUndefined();
    expect(automatedManual('Automatic (A1)')).toBeUndefined();
  });
});

describe('dropImpossibleCo2', () => {
  const car = (co2: number, combined: number, fuelType = 'gasoline') =>
    ({
      engine: { fuelType },
      fuelEconomy: { combined },
      epa: { co2, ghgScore: 6 },
    }) as unknown as Car;

  it('leaves out a CO₂ figure the car’s own MPG makes impossible', () => {
    // EPA's 2013 Mazda5: 456 g/mi at 24 MPG is 1.23 times what gasoline gives off.
    expect(dropImpossibleCo2(car(456, 24)).epa).toEqual({ ghgScore: 6 });
  });

  it('keeps one that agrees, and fuels it cannot judge', () => {
    expect(dropImpossibleCo2(car(370, 24)).epa?.co2).toBe(370);
    expect(dropImpossibleCo2(car(424, 24, 'diesel')).epa?.co2).toBe(424);
    expect(dropImpossibleCo2(car(0, 120, 'electric')).epa?.co2).toBe(0);
  });
});

describe('correctCylinderCount', () => {
  const engine = (
    make: string,
    model: string,
    year: number,
    displacement: number,
    cylinders: number,
  ) =>
    ({
      id: 'x',
      make,
      model,
      year,
      engine: { fuelType: 'gasoline', displacement, cylinders },
      provenance: {},
    }) as unknown as Car;

  it('puts back the cylinders EPA mistyped', () => {
    // EPA lists the 2025 M340i's 3.0-litre straight six as a four.
    const m340i = correctCylinderCount(engine('BMW', 'M340i xDrive Sedan', 2025, 3, 4));
    expect(m340i.engine.cylinders).toBe(6);
    expect(m340i.provenance['engine.cylinders']).toBe('curated');
    expect(correctCylinderCount(engine('Lexus', 'LX 470', 2000, 4.7, 6)).engine.cylinders).toBe(8);
  });

  it("leaves real fours and other years alone, the 968's 3.0 among them", () => {
    const porsche = engine('Porsche', '968', 1995, 3, 4);
    expect(correctCylinderCount(porsche)).toBe(porsche);
    const m340i = engine('BMW', 'M340i Sedan', 2024, 3, 6);
    expect(correctCylinderCount(m340i)).toBe(m340i);
  });
});

describe('unifyMakeSpelling', () => {
  it('gives every listing of a make the spelling most of them use', () => {
    const cars = [{ make: 'MINI' }, { make: 'MINI' }, { make: 'Mini' }, { make: 'Mazda' }];
    expect(unifyMakeSpelling(cars).map((c) => c.make)).toEqual(['MINI', 'MINI', 'MINI', 'Mazda']);
    // Untouched listings are the same objects.
    expect(unifyMakeSpelling(cars)[3]).toBe(cars[3]);
    // A maker's own capitals where EPA has others.
    expect(unifyMakeSpelling([{ make: 'Vinfast' }])[0].make).toBe('VinFast');
  });
});

describe('unifyModelSpelling', () => {
  const car = (model: string, year: number) => ({ make: 'Nissan', model, year });

  it('gives adjacent years one model spelling, the one most listings use', () => {
    const cars = [car('370z', 2009), car('370Z', 2010), car('370Z', 2011)];
    expect(unifyModelSpelling(cars).map((c) => c.model)).toEqual(['370Z', '370Z', '370Z']);
  });

  it('keeps spellings years apart, which name different cars', () => {
    const cars = [
      { make: 'Chevrolet', model: 'TrailBlazer AWD', year: 2005 },
      { make: 'Chevrolet', model: 'Trailblazer AWD', year: 2021 },
      { make: 'Chevrolet', model: 'Trailblazer AWD', year: 2022 },
    ];
    expect(unifyModelSpelling(cars).map((c) => c.model)).toEqual([
      'TrailBlazer AWD',
      'Trailblazer AWD',
      'Trailblazer AWD',
    ]);
  });
});
