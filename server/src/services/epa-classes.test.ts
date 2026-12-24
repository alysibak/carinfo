import { describe, expect, it } from 'vitest';
import { getAllCars } from './car.service.js';
import { EPA_CLASSES, epaClassParts } from '../shared/class-names.js';

describe('EPA’s size classes', () => {
  it('come apart from the drive EPA ends some with', () => {
    expect(epaClassParts('Midsize Cars')).toEqual({ name: 'Midsize Cars', drive: '' });
    expect(epaClassParts('Minivan - 2WD')).toEqual({ name: 'Minivan', drive: '2WD' });
    expect(epaClassParts('Standard Pickup Trucks/2wd')).toEqual({
      name: 'Standard Pickup Trucks',
      drive: '2WD',
    });
  });

  it('are all named, for the page in French', () => {
    const names = getAllCars().flatMap((car) =>
      car.epa?.vClass ? [epaClassParts(car.epa.vClass).name] : [],
    );
    const unnamed = names.filter((name) => !EPA_CLASSES.includes(name));
    // Room for a class EPA adds: it shows in English, and holds no refresh back.
    expect(unnamed.length, [...new Set(unnamed)].join(', ')).toBeLessThan(names.length * 0.01);
  });
});
