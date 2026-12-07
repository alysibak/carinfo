import { describe, expect, it, vi } from 'vitest';
import { getAllCars } from '../services/car.service.js';
import { complaintsFor } from '../services/safety-records.service.js';
import type * as SafetyRecords from '../services/safety-records.service.js';
import { vehicleSeo } from './vehicle-seo.js';

vi.mock('../services/safety-records.service.js', async (importOriginal) => ({
  ...(await importOriginal<typeof SafetyRecords>()),
  complaintsFor: vi.fn(),
}));

describe('a car page’s first HTML', () => {
  it('says how far the cars had gone when owners complained, for the year and each part', () => {
    vi.mocked(complaintsFor).mockReturnValue({
      complaints: 120,
      crashes: 0,
      fires: 0,
      injuries: 0,
      deaths: 0,
      parts: [
        ['POWER TRAIN', 60],
        ['ELECTRICAL SYSTEM', 20],
      ],
      km: [0, 4, 10, 20, 30, 10, 4, 2],
      partKm: { 'POWER TRAIN': [0, 0, 4, 10, 20, 6, 2, 0] },
    });
    const html = vehicleSeo(getAllCars()[0]).bodyHtml!;
    expect(html).toContain(
      'Owner complaints to NHTSA (U.S.): 120; of those that give the distance on the clock, half had gone less than 110,000 km',
    );
    expect(html).toMatch(
      /Transmission and drivetrain<\/a>: 60, half of them under 120,000 km<\/li>/,
    );
    // A part without enough distances is listed without one.
    expect(html).toMatch(/Electrical system<\/a>: 20<\/li>/);
  });

  it('says nothing of distances where too few complaints give one', () => {
    vi.mocked(complaintsFor).mockReturnValue({
      complaints: 4,
      crashes: 0,
      fires: 0,
      injuries: 0,
      deaths: 0,
      parts: [['POWER TRAIN', 4]],
    });
    const html = vehicleSeo(getAllCars()[0]).bodyHtml!;
    expect(html).toContain('Owner complaints to NHTSA (U.S.): 4<ul>');
    expect(html).not.toMatch(/ km<\/li>|half had gone/);
  });
});
