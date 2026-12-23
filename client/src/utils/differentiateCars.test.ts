import { describe, expect, it } from 'vitest';
import type { CarSpecs } from '../types/car.types';
import { differentiateCars, differentiateVsAnchor } from './differentiateCars';

function car(partial: Partial<CarSpecs> & Pick<CarSpecs, 'id' | 'make' | 'model'>): CarSpecs {
  const { engine, fuelEconomy, ...rest } = partial;
  return {
    year: 2022,
    provenance: {},
    transmission: { type: 'automatic' },
    driveType: 'FWD',
    bodyStyle: 'sedan',
    price: { msrp: 28000, isEstimated: true },
    ...rest,
    engine: {
      fuelType: 'gasoline',
      horsepower: 180,
      ...engine,
    },
    fuelEconomy: {
      city: 25,
      highway: 32,
      combined: 28,
      ...fuelEconomy,
    },
  };
}

describe('differentiateCars', () => {
  it('calls out the efficiency leader when MPG meaningfully differs', () => {
    const a = car({
      id: 'a',
      make: 'Toyota',
      model: 'Corolla',
      fuelEconomy: { city: 30, highway: 38, combined: 34 },
      engine: { fuelType: 'gasoline', horsepower: 139 },
    });
    const b = car({
      id: 'b',
      make: 'Honda',
      model: 'Civic',
      fuelEconomy: { city: 26, highway: 32, combined: 28 },
      engine: { fuelType: 'gasoline', horsepower: 158 },
    });
    const c = car({
      id: 'c',
      make: 'Mazda',
      model: '3',
      fuelEconomy: { city: 26, highway: 33, combined: 29 },
      engine: { fuelType: 'gasoline', horsepower: 186 },
    });

    const { byCarId, axes } = differentiateCars([a, b, c]);
    expect(byCarId.a.edge).toMatch(/least fuel.*L\/100 km/);
    expect(axes).toContain('Fuel use runs 6.9–8.4 L/100 km');
  });

  it('gives each electric car its own energy use, as EPA measured it', () => {
    // Both figures came from the same car: "15.8 kWh/100 km vs 15.8".
    const ev = (id: string, make: string, model: string, mpge: number, kWhPer100Mi: number) =>
      car({
        id,
        make,
        model,
        engine: { fuelType: 'electric', horsepower: undefined },
        fuelEconomy: { city: mpge, highway: mpge, combined: mpge },
        epa: { kWhPer100Mi } as CarSpecs['epa'],
      });
    const tesla = ev('t', 'Tesla', 'Model 3 RWD', 132, 25.5);
    const bolt = ev('b', 'Chevrolet', 'Bolt EV', 120, 28.1);

    const { byCarId, axes } = differentiateCars([tesla, bolt]);
    expect(byCarId.t.edge).toBe('Uses the least energy here (15.8 kWh/100 km vs 17.5)');
    expect(byCarId.b.edge).toBe('Uses the most energy here (17.5 kWh/100 km)');
    expect(axes).toContain('Energy use runs 15.8–17.5 kWh/100 km');
    expect(differentiateVsAnchor(tesla, [bolt]).b).toBe(
      'Uses more energy (17.5 vs 15.8 kWh/100 km)',
    );
  });

  it('flags a unique powertrain in the set', () => {
    const gas = car({ id: 'g', make: 'Toyota', model: 'Camry' });
    const ev = car({
      id: 'e',
      make: 'Tesla',
      model: 'Model 3',
      engine: { fuelType: 'electric', horsepower: 283 },
      fuelEconomy: { city: 130, highway: 120, combined: 125 },
      price: { msrp: 42000, isEstimated: true },
    });
    const { byCarId } = differentiateCars([gas, ev]);
    expect(byCarId.e.edge).toMatch(/electric/i);
  });

  it('explains close calls instead of inventing a fake winner', () => {
    const a = car({
      id: 'a',
      make: 'Toyota',
      model: 'Corolla',
      fuelEconomy: { city: 30, highway: 38, combined: 33 },
      engine: { fuelType: 'gasoline', horsepower: 169 },
      price: { msrp: 25000, isEstimated: true },
    });
    const b = car({
      id: 'b',
      make: 'Honda',
      model: 'Civic',
      fuelEconomy: { city: 30, highway: 38, combined: 33 },
      engine: { fuelType: 'gasoline', horsepower: 158 },
      price: { msrp: 25500, isEstimated: true },
    });
    const { byCarId } = differentiateCars([a, b]);
    expect(byCarId.a.edge.length).toBeGreaterThan(10);
    expect(byCarId.b.edge.length).toBeGreaterThan(10);
  });

  it('gives a measured edge before an estimated price', () => {
    const thrifty = car({
      id: 'thrifty',
      make: 'Toyota',
      model: 'Corolla',
      fuelEconomy: { city: 31, highway: 40, combined: 35 },
      price: { msrp: 19000, isEstimated: true },
    });
    const b = car({ id: 'b', make: 'Honda', model: 'Civic' });
    const c = car({
      id: 'c',
      make: 'Mazda',
      model: '3',
      price: { msrp: 29000, isEstimated: true },
    });
    const { byCarId, axes } = differentiateCars([thrifty, b, c]);
    expect(byCarId.thrifty.edge).toMatch(/least fuel/);
    expect(axes[0]).toMatch(/^Fuel use runs/);
  });
});

describe('differentiateVsAnchor', () => {
  it('phrases the alternative relative to the current car', () => {
    const current = car({
      id: 'cur',
      make: 'Toyota',
      model: 'RAV4',
      bodyStyle: 'suv',
      driveType: 'FWD',
      fuelEconomy: { city: 27, highway: 34, combined: 30 },
    });
    const alt = car({
      id: 'alt',
      make: 'Toyota',
      model: 'RAV4',
      bodyStyle: 'suv',
      driveType: 'AWD',
      fuelEconomy: { city: 25, highway: 32, combined: 28 },
      engine: { fuelType: 'gasoline', horsepower: 203 },
    });
    const edges = differentiateVsAnchor(current, [alt]);
    expect(edges.alt).toMatch(/AWD|snow|power|efficiency|thirst/i);
  });

  it('writes comparisons that read as sentences', () => {
    const camry = car({
      id: 'camry',
      make: 'Toyota',
      model: 'Camry',
      engine: { fuelType: 'gasoline', horsepower: 301 },
      fuelEconomy: { city: 22, highway: 32, combined: 26 },
      price: { msrp: 27000, isEstimated: true },
    });
    const accord = car({
      id: 'accord',
      make: 'Honda',
      model: 'Accord',
      engine: { fuelType: 'gasoline', horsepower: 193 },
      fuelEconomy: { city: 29, highway: 35, combined: 26 },
      price: { msrp: 28000, isEstimated: true },
    });
    const legacy = car({
      id: 'legacy',
      make: 'Subaru',
      model: 'Legacy',
      driveType: 'AWD',
      engine: { fuelType: 'gasoline', horsepower: 182 },
      price: { msrp: 32000, isEstimated: true },
    });
    const hybrid = car({
      id: 'hybrid',
      make: 'Toyota',
      model: 'Camry Hybrid',
      engine: { fuelType: 'hybrid', horsepower: 208 },
      fuelEconomy: { city: 51, highway: 53, combined: 52 },
    });
    const rav4 = car({ id: 'rav4', make: 'Toyota', model: 'RAV4', bodyStyle: 'suv' });
    const manual = car({
      id: 'manual',
      make: 'Toyota',
      model: 'Camry',
      transmission: { type: 'manual' },
      engine: { fuelType: 'gasoline', horsepower: 301 },
      fuelEconomy: { city: 22, highway: 32, combined: 26 },
      price: { msrp: 27000, isEstimated: true },
    });
    const edges = differentiateVsAnchor(camry, [accord, legacy, hybrid, rav4, manual]);
    expect(edges.accord).toBe('Less power (193 vs 301 hp)');
    expect(edges.legacy).toBe(
      'AWD, which this car lacks: better in snow · Less power (182 vs 301 hp)',
    );
    expect(edges.hybrid).toBe('Hybrid, not gas (4.5 vs 9.0 L/100 km) · Less power (208 vs 301 hp)');
    expect(edges.rav4).toMatch(/^An SUV, not a sedan/);
    expect(edges.manual).toBe('Manual, not automatic');
    for (const line of Object.values(edges)) expect(line).not.toMatch(/than this car|vs this car/);
    // A near twin still gets figures.
    const twin = car({
      id: 'twin',
      make: 'Honda',
      model: 'Accord',
      engine: { fuelType: 'gasoline', horsepower: 290 },
      fuelEconomy: { city: 22, highway: 32, combined: 26 },
      price: { msrp: 27500, isEstimated: true },
    });
    expect(differentiateVsAnchor(camry, [twin]).twin).toBe(
      'Much the same on paper (9.0 vs 9.0 L/100 km, 290 vs 301 hp)',
    );
  });

  it('compares measured figures, never the estimated price', () => {
    const camry = car({
      id: 'camry',
      make: 'Toyota',
      model: 'Camry',
      year: 2023,
      engine: { fuelType: 'gasoline', horsepower: 301 },
      fuelEconomy: { city: 22, highway: 33, combined: 26 },
      price: { msrp: 29000, isEstimated: true },
    });
    const optima = car({
      id: 'optima',
      make: 'Kia',
      model: 'Optima',
      year: 2020,
      engine: { fuelType: 'gasoline', horsepower: 245 },
      fuelEconomy: { city: 21, highway: 30, combined: 24 },
      price: { msrp: 23000, isEstimated: true },
    });
    expect(differentiateVsAnchor(camry, [optima]).optima).toBe('Less power (245 vs 301 hp)');
    // With nothing measured apart, an estimated price does not speak for it.
    const cheaper = car({
      id: 'cheaper',
      make: 'Toyota',
      model: 'Camry',
      year: 2023,
      engine: { fuelType: 'gasoline', horsepower: 301 },
      fuelEconomy: { city: 22, highway: 33, combined: 26 },
      price: { msrp: 23000, isEstimated: true },
    });
    expect(differentiateVsAnchor(camry, [cheaper]).cheaper).toBe(
      'Much the same on paper (9.0 vs 9.0 L/100 km, 301 vs 301 hp)',
    );
  });

  it('names a bigger trunk, and a newer year only when nothing measured differs more', () => {
    const civic = car({
      id: 'civic',
      make: 'Honda',
      model: 'Civic',
      year: 2018,
      engine: { fuelType: 'gasoline', horsepower: 158 },
      fuelEconomy: { city: 30, highway: 40, combined: 34 },
      epa: { luggageVolumeCuFt: 15 },
    });
    const bigger = car({
      id: 'bigger',
      make: 'Kia',
      model: 'Forte',
      year: 2020,
      engine: { fuelType: 'gasoline', horsepower: 147 },
      fuelEconomy: { city: 31, highway: 41, combined: 35 },
      epa: { luggageVolumeCuFt: 18 },
    });
    expect(differentiateVsAnchor(civic, [bigger]).bigger).toBe('Bigger trunk (510 vs 425 L)');
  });
});
