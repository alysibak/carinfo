import { describe, expect, it } from 'vitest';
import { carVsMine } from './carVsMine';
import type { CarDashboard, CarSpecs } from '../types/car.types';

const car = (over: Partial<CarSpecs> & { engine?: Partial<CarSpecs['engine']> }): CarSpecs =>
  ({
    id: 'x',
    make: 'Honda',
    model: 'Civic',
    year: 2015,
    provenance: {},
    fuelEconomy: { city: 30, highway: 40, combined: 34 },
    transmission: { type: 'automatic' },
    driveType: 'FWD',
    bodyStyle: 'sedan',
    ...over,
    engine: { fuelType: 'gasoline', horsepower: 158, ...over.engine },
  }) as CarSpecs;

const dash = (c: CarSpecs, running: number, value: number, unvalued = false): CarDashboard =>
  ({
    car: c,
    annualRunningCost: { low: running - 100, mid: running, high: running + 100 },
    ownership: {
      marketValue: { low: value - 1000, mid: value, high: value + 1000 },
      ...(unvalued ? { unvalued: { reason: 'collector' } } : {}),
    },
  }) as unknown as CarDashboard;

const MINE = dash(car({ safetyRating: { overall: 4 } }), 2804, 9040);

describe('a car set against the visitor’s own', () => {
  it('reads each figure as this car’s against yours, saying which comes out ahead', () => {
    const here = dash(
      car({
        id: 'y',
        model: 'RAV4',
        year: 2019,
        fuelEconomy: { city: 27, highway: 34, combined: 30 },
        engine: { fuelType: 'gasoline', horsepower: 203 },
        safetyRating: { overall: 5 },
      }),
      3226,
      22480,
    );
    const rows = carVsMine(here, MINE);
    expect(rows.map((row) => row.key)).toEqual([
      'efficiency',
      'running',
      'crash',
      'power',
      'value',
    ]);
    const [fuel, running, crash, power, value] = rows;
    expect(fuel).toMatchObject({
      here: '7.8 L/100 km',
      yours: '6.9 L/100 km',
      difference: '0.9 L/100 km more',
      ahead: 'yours',
    });
    expect(running).toMatchObject({
      here: '$3,230',
      yours: '$2,800',
      difference: '$430 more a year',
      ahead: 'yours',
    });
    expect(crash).toMatchObject({ difference: '1 star more', ahead: 'this' });
    expect(power).toMatchObject({ here: '203 hp', difference: '45 hp more', ahead: null });
    expect(value).toMatchObject({ here: '$22,500', yours: '$9,000', difference: '$13,500 more' });
  });

  it('leaves out a figure either car lacks, and values where either is not valued', () => {
    const here = dash(
      car({ id: 'y', engine: { fuelType: 'gasoline', horsepower: undefined } }),
      2804,
      30000,
      true,
    );
    const keys = carVsMine(here, MINE).map((row) => row.key);
    expect(keys).not.toContain('crash');
    expect(keys).not.toContain('power');
    expect(keys).not.toContain('value');
    expect(carVsMine(here, MINE).find((row) => row.key === 'running')?.difference).toBe('The same');
  });

  it('shows an electric car’s energy beside a gasoline car’s fuel, without a difference', () => {
    const ev = dash(
      car({
        id: 'ev',
        fuelEconomy: { city: 130, highway: 110, combined: 120 },
        engine: { fuelType: 'electric' },
      }),
      1500,
      25000,
    );
    const [fuel] = carVsMine(ev, MINE);
    expect(fuel).toMatchObject({ label: 'Fuel or energy use', difference: '', ahead: null });
    expect(fuel.here).toMatch(/kWh\/100 km$/);
  });
});
