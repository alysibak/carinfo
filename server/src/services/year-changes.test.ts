import { describe, expect, it } from 'vitest';
import { modelYearChanges, mostlyNew, newThisYear } from './year-changes.js';
import { generationRuns } from '../utils/generations.js';
import type { Car, DriveType, FuelType, ModelYearSummary } from '../types/car.types.js';

interface Spec {
  fuel?: FuelType;
  litres?: number;
  cylinders?: number;
  turbo?: boolean;
  /** EPA's code: "Automatic (S6)", "Automatic (AV-S7)", "Manual 6-spd". */
  gearbox?: string;
  drive?: DriveType;
}

let n = 0;
function car(year: number, spec: Spec = {}): Car {
  const gearbox = spec.gearbox ?? 'Automatic (S6)';
  return {
    id: `test-${n++}`,
    make: 'Test',
    model: 'Model',
    year,
    trim: 'base',
    engine: {
      fuelType: spec.fuel ?? 'gasoline',
      displacement: spec.litres ?? 2.5,
      cylinders: spec.cylinders ?? 4,
      ...(spec.turbo ? { aspiration: 'turbocharged' } : {}),
    },
    transmission: {
      type: /^Manual/.test(gearbox) ? 'manual' : /AV|variable/.test(gearbox) ? 'cvt' : 'automatic',
      description: gearbox,
    },
    driveType: spec.drive ?? 'FWD',
    bodyStyle: 'sedan',
    fuelEconomy: {},
  } as unknown as Car;
}

/** A model line: its cars by year, each year's summary as the overview makes it. */
function line(
  years: Record<number, Spec[]>,
  extra: Record<number, Partial<ModelYearSummary>> = {},
  listingFrom = 2100,
) {
  const byYear = new Map<number, Car[]>();
  const summaries = new Map<number, ModelYearSummary>();
  for (const [key, specs] of Object.entries(years)) {
    const year = Number(key);
    const cars = specs.map((spec) => car(year, spec));
    byYear.set(year, cars);
    summaries.set(year, {
      year,
      carId: cars[0].id,
      configurations: cars.length,
      fuelTypes: [...new Set(cars.map((c) => c.engine.fuelType))],
      bodyStyles: ['sedan'],
      ...extra[year],
    });
  }
  const newestFirst = [...summaries.values()].sort((a, b) => b.year - a.year);
  const starts = new Set(generationRuns(newestFirst).map((run) => run.from));
  return { byYear, changes: modelYearChanges(byYear, summaries, listingFrom, starts) };
}

describe('what changed in a model year', () => {
  it('says one gearbox in place of another, and an engine added', () => {
    const { changes } = line({
      2014: [{ gearbox: 'Automatic 5-spd' }],
      2015: [
        { gearbox: 'Automatic (AV-S7)' },
        { litres: 1.5, turbo: true, gearbox: 'Automatic (AV-S7)' },
      ],
    });
    expect(changes.get(2015)).toEqual([
      {
        kind: 'engine',
        fuel: 'gasoline',
        now: { litres: 1.5, cylinders: 4, aspiration: 'turbocharged' },
      },
      {
        kind: 'gearbox',
        fuel: 'gasoline',
        now: { type: 'cvt' },
        was: { type: 'automatic', speeds: 5 },
      },
    ]);
  });

  it('pairs a manual only with a manual', () => {
    const { changes } = line({
      2009: [{ gearbox: 'Automatic 5-spd' }, { gearbox: 'Manual 5-spd' }],
      2010: [{ gearbox: 'Automatic (S6)' }, { gearbox: 'Manual 6-spd' }],
      2011: [{ gearbox: 'Automatic (AV-S7)' }],
    });
    expect(changes.get(2010)).toEqual([
      {
        kind: 'gearbox',
        fuel: 'gasoline',
        now: { type: 'automatic', speeds: 6 },
        was: { type: 'automatic', speeds: 5 },
      },
      {
        kind: 'gearbox',
        fuel: 'gasoline',
        now: { type: 'manual', speeds: 6 },
        was: { type: 'manual', speeds: 5 },
      },
    ]);
    // A CVT does not take a manual's place: one added, the others dropped.
    expect(changes.get(2011)).toEqual([
      {
        kind: 'gearbox',
        fuel: 'gasoline',
        now: { type: 'cvt' },
        was: { type: 'automatic', speeds: 6 },
      },
      { kind: 'gearbox', fuel: 'gasoline', was: { type: 'manual', speeds: 6 } },
    ]);
  });

  it('says nothing of a flip the next year undoes, nor of its undoing', () => {
    // EPA's 2016 listing reads 8 gears for the 6 of the years either side.
    const { changes } = line({
      2015: [{ gearbox: 'Automatic (S6)' }],
      2016: [{ gearbox: 'Automatic (S8)' }],
      2017: [{ gearbox: 'Automatic (S6)' }],
    });
    expect(changes.get(2016)).toBeUndefined();
    expect(changes.get(2017)).toBeUndefined();
  });

  it('takes one engine or gearbox listed two ways for one', () => {
    const { changes } = line({
      // 6.2 L one year, 6.3 L the next: the same engine.
      2010: [{ litres: 6.2, cylinders: 8, gearbox: 'Automatic 7-spd' }],
      // An automatic coded an automated manual: the same gearbox.
      2011: [{ litres: 6.3, cylinders: 8, gearbox: 'Automatic (AM7)' }],
    });
    expect(changes.get(2011)).toBeUndefined();
  });

  it('tells a turbo engine from the same size without', () => {
    const { changes } = line({
      2016: [{ litres: 2.0 }],
      2017: [{ litres: 2.0 }, { litres: 2.0, turbo: true }],
    });
    expect(changes.get(2017)).toEqual([
      {
        kind: 'engine',
        fuel: 'gasoline',
        now: { litres: 2, cylinders: 4, aspiration: 'turbocharged' },
      },
    ]);
  });

  it('takes AWD and 4WD for one, and says a drive in place of another', () => {
    const { changes } = line({
      2018: [{ drive: 'FWD' }, { drive: 'AWD' }],
      2019: [{ drive: 'FWD' }, { drive: '4WD' }],
      2020: [{ drive: 'RWD' }, { drive: '4WD' }],
    });
    expect(changes.get(2019)).toBeUndefined();
    expect(changes.get(2020)).toEqual([{ kind: 'drive', now: 'RWD', was: 'FWD' }]);
  });

  it('compares a fuel’s engines with that fuel’s only', () => {
    // A hybrid's CVT is no change to the gasoline car's gearbox.
    const { changes } = line({
      2015: [{ gearbox: 'Automatic (S6)' }],
      2016: [
        { gearbox: 'Automatic (S6)' },
        { fuel: 'hybrid', gearbox: 'Automatic (variable gear ratios)' },
      ],
    });
    expect(changes.get(2016)).toEqual([{ kind: 'fuel', now: 'hybrid' }]);
  });

  it('says nothing across a gap but a new generation', () => {
    const { changes } = line(
      { 2011: [{ litres: 4.0, cylinders: 6 }], 2019: [{ litres: 2.3, turbo: true }] },
      { 2011: { generation: 'PX' }, 2019: { generation: 'P703' } },
    );
    expect(changes.get(2019)).toEqual([{ kind: 'generation' }]);
  });

  it('says a new generation in its first year, though that year has both', () => {
    // The 2004 F-150 was the new truck and the old one: "New generation" stood under 2005.
    const { changes } = line(
      { 2003: [{}], 2004: [{}], 2005: [{}] },
      {
        2003: { generation: '10th generation (1997–2004)' },
        2005: { generation: '11th generation (2004–2008)' },
      },
    );
    expect(changes.get(2004)).toEqual([{ kind: 'generation' }]);
    expect(changes.get(2005)).toBeUndefined();
  });

  it('says only what was added in a year EPA is still listing', () => {
    const { changes } = line(
      {
        2026: [{ gearbox: 'Automatic (S6)' }, { gearbox: 'Manual 6-spd' }, { drive: 'AWD' }],
        // So far EPA lists one 2027: no manual or AWD yet, and a new hybrid.
        2027: [{ gearbox: 'Automatic (S8)' }, { fuel: 'hybrid' }],
      },
      {},
      2027,
    );
    expect(changes.get(2027)).toEqual([
      { kind: 'fuel', now: 'hybrid' },
      { kind: 'gearbox', fuel: 'gasoline', now: { type: 'automatic', speeds: 8 } },
    ]);
  });

  it('weighs no year EPA is still listing against the year before it', () => {
    // 2027's 2.0 L turbo is not listed yet; 2026's is not a flip.
    const { changes } = line(
      {
        2025: [{ litres: 2.5 }],
        2026: [{ litres: 2.5 }, { litres: 2.0, turbo: true }],
        2027: [{ litres: 2.5 }],
      },
      {},
      2027,
    );
    expect(changes.get(2026)).toEqual([
      {
        kind: 'engine',
        fuel: 'gasoline',
        now: { litres: 2, cylinders: 4, aspiration: 'turbocharged' },
      },
    ]);
  });

  it('says a warning made standard only between years NHTSA tested', () => {
    const { changes } = line(
      { 2017: [{}], 2018: [{}], 2019: [{}], 2020: [{}] },
      {
        2017: { standardTech: [] },
        2018: { standardTech: ['fcw'] },
        2020: { standardTech: ['fcw', 'ldw'] },
      },
    );
    expect(changes.get(2018)).toEqual([{ kind: 'standard', feature: 'fcw' }]);
    // 2019 untested: 2020 says nothing of the year before.
    expect(changes.get(2020)).toBeUndefined();
  });

  it('leaves out a gearbox list a code with no gear count leaves unknown', () => {
    const { changes } = line({
      1996: [{ gearbox: 'Automatic 4-spd' }],
      1997: [{ gearbox: 'Automatic' }],
    });
    expect(changes.get(1997)).toBeUndefined();
  });

  it('names a car’s engine or gearbox new where its year added it', () => {
    const { byYear, changes } = line({
      2016: [{ litres: 2.4, gearbox: 'Automatic (AV-S7)' }],
      2017: [
        { litres: 2.4, gearbox: 'Automatic (AV-S7)' },
        { litres: 1.5, turbo: true, gearbox: 'Automatic (AV-S7)' },
      ],
    });
    const [base, turbo] = byYear.get(2017)!;
    expect(newThisYear(turbo, changes.get(2017))).toEqual(['engine']);
    expect(newThisYear(base, changes.get(2017))).toEqual([]);
  });

  it('counts a part as the year’s new one where at least half its versions have it', () => {
    const { byYear, changes } = line({
      2001: [{ gearbox: 'Automatic 5-spd' }, { gearbox: 'Automatic 5-spd', drive: 'AWD' }],
      // Half the versions on the new turbo; a manual on one in four.
      2002: [
        { gearbox: 'Automatic 5-spd' },
        { gearbox: 'Manual 5-spd' },
        { litres: 2.0, turbo: true, gearbox: 'Automatic 5-spd' },
        { litres: 2.0, turbo: true, gearbox: 'Automatic 5-spd', drive: 'AWD' },
      ],
    });
    expect(changes.get(2002)).toContainEqual({
      kind: 'gearbox',
      fuel: 'gasoline',
      now: { type: 'manual', speeds: 5 },
    });
    expect(mostlyNew(byYear.get(2002)!, changes.get(2002))).toEqual(['engine']);
    expect(mostlyNew(byYear.get(2001)!, changes.get(2001))).toEqual([]);
  });
});
