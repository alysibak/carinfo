import { describe, expect, it } from 'vitest';
import type { BodyStyle, Car, DriveType } from '../types/car.types.js';
import { resolveFourWheelDrive } from './four-wheel-drive.js';

const car = (
  make: string,
  model: string,
  year: number,
  driveType: DriveType,
  bodyStyle: BodyStyle = 'suv',
  driveFrom: 'epa' | 'estimated' = 'epa',
) =>
  ({
    id: `${make}-${model}-${year}`.toLowerCase().replace(/\W+/g, '-'),
    make,
    model,
    year,
    provenance: { driveType: driveFrom },
    engine: { fuelType: 'gasoline', displacement: 3.5, cylinders: 6 },
    fuelEconomy: { combined: 20 },
    transmission: { type: 'automatic' },
    driveType,
    bodyStyle,
  }) as Car;

/** One line per make and name less its drive, as the catalog's line keys read. */
const lineOf = (c: Car) => `${c.make}|${c.model.replace(/\s*\b(?:4WD|AWD|2WD|4x4)\b.*$/i, '')}`;

const drives = (cars: Car[]) => resolveFourWheelDrive(cars, lineOf).cars.map((c) => c.driveType);

describe('resolveFourWheelDrive', () => {
  it('reads an older 4WD as the drive EPA gives its line once it tells them apart', () => {
    const resolved = resolveFourWheelDrive(
      [
        // EPA's "4-Wheel or All-Wheel Drive", read as AWD.
        car('Toyota', 'Tacoma 4WD', 2005, 'AWD', 'truck'),
        car('Toyota', 'RAV4 4WD', 2005, 'AWD'),
        // From 2010 EPA files the Tacoma 4-wheel drive and the RAV4 all-wheel.
        car('Toyota', 'Tacoma 4WD', 2011, '4WD', 'truck'),
        car('Toyota', 'RAV4 4WD', 2011, 'AWD'),
      ],
      lineOf,
    );
    expect(resolved.cars.map((c) => c.driveType)).toEqual(['4WD', 'AWD', '4WD', 'AWD']);
    expect(resolved.changed).toBe(1);
    // One of the two drives EPA wrote: still EPA's.
    expect(resolved.cars[0].provenance.driveType).toBe('epa');
  });

  it('goes by the name for a line gone by 2010, save a car or minivan', () => {
    expect(
      drives([
        car('Chevrolet', 'K1500 Pickup 4WD', 1999, 'AWD', 'truck'),
        car('Chrysler', 'Town and Country 4WD', 1998, 'AWD', 'minivan'),
        car('Suzuki', 'Aerio 4WD', 2004, 'AWD', 'sedan'),
      ]),
    ).toEqual(['4WD', 'AWD', 'AWD']);
  });

  it('takes "AWD" in the name over EPA’s 4-wheel class, and says so', () => {
    const resolved = resolveFourWheelDrive(
      [car('Tesla', 'Model S AWD - 85D', 2015, '4WD', 'sedan')],
      lineOf,
    );
    expect(resolved.cars[0].driveType).toBe('AWD');
    expect(resolved.cars[0].provenance.driveType).toBe('estimated');
  });

  it('leaves EPA’s own classes from 2010 on, and drives set from the name', () => {
    const pilot = car('Honda', 'Pilot 4WD', 2011, 'AWD');
    const ml = car('Mercedes-Benz', 'ML350 4matic', 2011, 'AWD', 'suv', 'estimated');
    const resolved = resolveFourWheelDrive([pilot, ml], lineOf);
    expect(resolved.changed).toBe(0);
    expect(resolved.cars[0]).toBe(pilot);
  });
});
