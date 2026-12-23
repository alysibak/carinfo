import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Car } from '../types/car.types.js';
import type * as CarService from './car.service.js';

/**
 * A fresh checkout has cars.json but no cars-ready.json until its first
 * build, so the server joins each car's figures itself as it starts. The data
 * loads once per process: this takes a fresh copy of the service.
 */
function mini(year: number, make: string): Car {
  return {
    id: `mini-cooper-${year}`,
    make,
    model: 'Cooper',
    year,
    provenance: {},
    engine: { fuelType: 'gasoline', displacement: 1.5, cylinders: 3 },
    fuelEconomy: { city: 28, highway: 37, combined: 31 },
    transmission: { type: 'automatic' },
    driveType: 'FWD',
    bodyStyle: 'hatchback',
  };
}

let folder: string;
let service: typeof CarService;

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'carinfo-'));
  const cars = [mini(2024, 'MINI'), mini(2025, 'MINI'), mini(2026, 'Mini')];
  writeFileSync(
    join(folder, 'cars.json'),
    JSON.stringify({ cars, lastUpdated: '2026-12-01T00:00:00.000Z' }),
  );
  vi.resetModules();
  vi.doMock('../utils/data-paths.js', () => ({
    resolveDataFile: (name: string) => (name === 'cars.json' ? join(folder, name) : null),
    dataFileCandidates: (name: string) => [name],
  }));
  service = await import('./car.service.js');
});

afterAll(() => {
  vi.doUnmock('../utils/data-paths.js');
  vi.resetModules();
  rmSync(folder, { recursive: true });
});

describe('without the built database', () => {
  it('spells a make one way in every year, as the built one does', () => {
    expect(service.getAllCars().map((car) => car.make)).toEqual(['MINI', 'MINI', 'MINI']);
  });
});
