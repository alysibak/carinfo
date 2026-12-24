import { describe, expect, it } from 'vitest';
import type { Car } from '../types/car.types.js';
import { markTwinListings } from './twin-listings.js';

const ID = 'chevrolet-silverado-2wd-2022-silverado-automatic-8-spd';

function car(overrides: Partial<Car> & Pick<Car, 'id'>): Car {
  return {
    make: 'Chevrolet',
    model: 'Silverado 2WD',
    year: 2022,
    trim: 'silverado-automatic-8-spd',
    provenance: { 'engine.horsepower': 'curated' },
    engine: { fuelType: 'gasoline', displacement: 2.7, cylinders: 4, horsepower: 310 },
    fuelEconomy: { city: 19, highway: 22, combined: 20 },
    transmission: { type: 'automatic', speeds: 8, description: 'Automatic 8-spd' },
    driveType: 'RWD',
    bodyStyle: 'truck',
    epa: { co2: 441, annualFuelCost: 3100 },
    ...overrides,
  };
}

const twinOf = (cars: Car[]) =>
  Object.fromEntries(markTwinListings(cars).cars.map((c) => [c.id, c.twinOf]));

describe('markTwinListings', () => {
  it('sets a listing alike in all a reader sees aside for the one with the plain ID', () => {
    const plain = car({ id: ID, epaId: 44730 });
    // Apart only in bookkeeping: where a figure came from, a gram of CO2.
    const twin = car({
      id: `${ID}-epa44728`,
      epaId: 44728,
      provenance: { 'engine.horsepower': 'estimated' },
      engine: { ...plain.engine, horsepowerBasis: 'sibling' },
      epa: { co2: 442, annualFuelCost: 3100 },
    });
    // Wherever it comes in the corpus.
    expect(twinOf([twin, plain])).toEqual({ [ID]: undefined, [`${ID}-epa44728`]: ID });
    expect(markTwinListings([plain, twin]).twins).toBe(1);
  });

  it('keeps EPA’s lowest row where no twin has the plain ID', () => {
    // The plain ID is another engine with the same gearbox.
    const v8 = car({ id: ID, engine: { fuelType: 'gasoline', displacement: 5.3, cylinders: 8 } });
    expect(twinOf([car({ id: `${ID}-epa44729` }), car({ id: `${ID}-epa44728` }), v8])).toEqual({
      [ID]: undefined,
      [`${ID}-epa44728`]: undefined,
      [`${ID}-epa44729`]: `${ID}-epa44728`,
    });
  });

  it('keeps apart listings a reader can tell apart, and those of other trims', () => {
    const plain = car({ id: ID });
    const cars = [
      plain,
      // Rated on premium: its fuel costs more.
      car({ id: `${ID}-epa1`, epa: { co2: 441, annualFuelCost: 3650, premiumFuel: true } }),
      car({ id: `${ID}-epa2`, engine: { ...plain.engine, mildHybrid: true } }),
      car({ id: `${ID}-epa3`, fuelEconomy: { city: 19, highway: 23, combined: 20 } }),
      car({ id: 'chevrolet-silverado-2wd-2022-silverado-manual-6-spd' }),
    ];
    const { cars: out, twins } = markTwinListings(cars);
    expect(twins).toBe(0);
    expect(out).toBe(cars);
  });
});
