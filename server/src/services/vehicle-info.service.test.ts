import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VehicleInfoFile } from '../types/vehicle.types.js';
import type * as DataPaths from '../utils/data-paths.js';
import { __resetVehicles, getVehicleModel } from './vehicles.service.js';

/** The info file the service reads, here one this test writes; the other files are the real ones. */
const fixture = vi.hoisted(() => ({ path: '' }));
vi.mock('../utils/data-paths.js', async (importOriginal) => {
  const real = await importOriginal<typeof DataPaths>();
  return {
    ...real,
    resolveDataFile: (name: string) =>
      name === 'vehicle-info.json' ? fixture.path || null : real.resolveDataFile(name),
  };
});

const file: VehicleInfoFile = {
  builtAt: '2026-12-01',
  source: 'https://en.wikipedia.org',
  tireSource: 'https://data.transportation.gov',
  models: {
    '/motorcycles/harley-davidson/street-glide': {
      title: 'Harley-Davidson Street Glide',
      url: 'https://en.wikipedia.org/wiki/Harley-Davidson_Street_Glide',
      facts: [['Engine', '1,746 cc V-twin']],
    },
  },
  tires: {
    '/tires/cooper/cs5': {
      line: 'COOPER CS5 ULTRA TOURING',
      treadwear: [780, 780],
      traction: ['A'],
      temperature: ['A'],
      sizes: 40,
    },
  },
};

const dir = mkdtempSync(join(tmpdir(), 'vehicle-info-'));
const write = (text: string) => {
  fixture.path = join(dir, 'vehicle-info.json');
  writeFileSync(fixture.path, text);
};

describe('what each vehicle is, where collected', () => {
  beforeEach(() => {
    __resetVehicles();
  });
  afterAll(() => {
    fixture.path = '';
    __resetVehicles();
  });

  it('gives a model its article’s facts and a tire line its grades', () => {
    write(JSON.stringify(file));
    const glide = getVehicleModel('motorcycles', 'harley-davidson', 'street-glide')!;
    expect(glide.info).toEqual(file.models['/motorcycles/harley-davidson/street-glide']);
    expect(glide.tireGrades).toBeUndefined();
    const tire = getVehicleModel('tires', 'cooper', 'cs5')!;
    expect(tire.tireGrades).toEqual(file.tires['/tires/cooper/cs5']);
    expect(tire.info).toBeUndefined();
  });

  it('serves the page without it when the file is missing or broken', () => {
    fixture.path = '';
    expect(getVehicleModel('motorcycles', 'harley-davidson', 'street-glide')!.info).toBeUndefined();
    __resetVehicles();
    write('{ not json');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(getVehicleModel('motorcycles', 'harley-davidson', 'street-glide')!.info).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
