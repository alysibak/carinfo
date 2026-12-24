import type { Car } from '../types/car.types.js';
import { resolveShoppingSegment, resolveVehicleTaxonomy } from './vehicle-taxonomy.js';
import {
  estimatePerformanceHorsepower,
  shouldOverrideHorsepower,
} from './performance-hp-estimates.js';

/** Apply body-style, model, category, and performance corrections at load/search time. */
export function applyVehicleTaxonomy(car: Car): Car {
  const taxonomy = resolveVehicleTaxonomy(car);
  let next: Car = {
    ...car,
    model: taxonomy.displayModel,
    bodyStyle: taxonomy.bodyStyle,
    vehicleCategory: taxonomy.vehicleCategory,
    shoppingSegment: taxonomy.shoppingSegment,
    ownershipProfile: taxonomy.ownershipProfile,
  };

  const perfHp = estimatePerformanceHorsepower(next);
  const currentHp = next.engine.horsepower;
  if (perfHp != null && shouldOverrideHorsepower(next, currentHp)) {
    next = {
      ...next,
      engine: { ...next.engine, horsepower: perfHp },
      provenance: {
        ...next.provenance,
        'engine.horsepower':
          currentHp != null ? 'estimated' : (next.provenance['engine.horsepower'] ?? 'estimated'),
      },
    };
  }

  const prov = { ...next.provenance };
  if (taxonomy.bodyStyle !== car.bodyStyle) prov.bodyStyle = 'estimated';
  if (taxonomy.displayModel !== car.model) prov.model = 'estimated';
  if (taxonomy.vehicleCategory) prov.vehicleCategory = 'estimated';
  if (taxonomy.shoppingSegment) prov.shoppingSegment = 'estimated';

  return { ...next, provenance: prov };
}

/**
 * Re-derive the shopping segment after a corpus pass changed a car's
 * horsepower (the segment reads it: 400 hp makes a coupe a muscle car). Only
 * the horsepower changed, so the body style stands: inferred again, every
 * 2008-14 WRX and STI hatchback whose rating was corrected read as a wagon,
 * and so as a sport sedan.
 */
export function refreshShoppingSegment(car: Car): Car {
  const { shoppingSegment, ownershipProfile } = resolveShoppingSegment(car);
  if (shoppingSegment === car.shoppingSegment) return car;
  return { ...car, shoppingSegment, ownershipProfile };
}
