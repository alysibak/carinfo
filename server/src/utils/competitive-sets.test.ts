import { describe, expect, it } from 'vitest';
import type { CarSpecs } from '../types/car.types.js';
import {
  competitiveClassLabel,
  competitiveSets,
  sharesCompetitiveSet,
} from './competitive-sets.js';

const car = (make: string, model: string, over: Partial<CarSpecs> = {}): CarSpecs =>
  ({
    make,
    model,
    year: 2022,
    bodyStyle: 'sedan',
    engine: { fuelType: 'gasoline' },
    ...over,
  }) as CarSpecs;

describe('competitive sets', () => {
  it('puts nameplates in the class shoppers compare them in', () => {
    expect(competitiveSets(car('Toyota', 'Camry'))).toEqual(['midsize-car']);
    expect(competitiveSets(car('Honda', 'Civic 4Dr'))).toEqual(['compact-car']);
    // The 2019+ Type R is a "Civic 5Dr" to EPA; its trim says what it is.
    expect(competitiveSets(car('Honda', 'Civic 5Dr', { variant: 'Type R' }))).toEqual([
      'sport-compact',
    ]);
    expect(competitiveSets(car('Ford', 'F150 Pickup 4WD', { bodyStyle: 'truck' }))).toEqual([
      'full-size-pickup',
    ]);
    expect(competitiveSets(car('Ford', 'F-150 Lightning 4WD', { bodyStyle: 'truck' }))).toEqual([
      'ev-pickup',
    ]);
    expect(competitiveSets(car('Audi', 'e-tron GT'))).toEqual(['ev-sedan']);
    expect(competitiveSets(car('Jeep', 'New Wrangler 4WD', { bodyStyle: 'suv' }))).toEqual([
      'off-roader',
    ]);
  });

  it('reads the generation where a name changed class', () => {
    const trailblazer = (year: number) =>
      competitiveSets(car('Chevrolet', 'Trailblazer AWD', { year, bodyStyle: 'suv' }));
    expect(trailblazer(2006)).toEqual(['midsize-suv']);
    expect(trailblazer(2022)).toEqual(['subcompact-suv']);
  });

  it('knows the cars sold only in Canada by their names there', () => {
    const only = (make: string, model: string, bodyStyle: CarSpecs['bodyStyle'] = 'sedan') =>
      competitiveSets(car(make, model, { year: 2009, bodyStyle }));
    expect(only('Kia', 'Magentis')).toEqual(['midsize-car']);
    expect(only('Nissan', 'Qashqai AWD', 'suv')).toEqual(['subcompact-suv']);
    expect(only('Mercedes-Benz', 'B 200 Turbo', 'hatchback')).toEqual(['entry-luxury-car']);
    expect(only('Acura', 'CSX')).toEqual(['entry-luxury-car']);
    expect(only('Acura', '1.7EL')).toEqual(['entry-luxury-car']);
    expect(only('Volkswagen', 'City Golf', 'hatchback')).toEqual(['compact-car']);
    expect(only('Pontiac', 'Pursuit')).toEqual(['compact-car']);
    expect(only('Chevrolet', 'Orlando', 'suv')).toEqual(['compact-suv']);
  });

  it('puts an SUV of a year with two rows among the midsize ones', () => {
    const explorer = (year: number) =>
      competitiveSets(car('Ford', 'Explorer 4WD', { year, bodyStyle: 'suv' }));
    expect(explorer(1998)).toEqual(['midsize-suv']);
    expect(explorer(2015)).toEqual(['three-row-suv']);
    // The 2024 Santa Fe gained the third row the car before it had lost.
    const santaFe = (year: number) =>
      competitiveSets(car('Hyundai', 'Santa Fe AWD', { year, bodyStyle: 'suv' }));
    expect(santaFe(2021)).toEqual(['midsize-suv']);
    expect(santaFe(2025)).toEqual(['midsize-suv', 'three-row-suv']);
  });

  it('goes by the car where one name covers two', () => {
    const sets = (make: string, model: string, bodyStyle: CarSpecs['bodyStyle']) =>
      competitiveSets(car(make, model, { bodyStyle }));
    // The 2027 car is an electric SUV; it was among the affordable sports cars.
    expect(sets('Mitsubishi', 'Eclipse Sportback', 'suv')).toEqual(['small-ev']);
    expect(sets('Mitsubishi', 'Eclipse', 'coupe')).toEqual(['affordable-sports-car']);
    expect(sets('BMW', 'i3 50 xDrive Sedan (20 inch Summer Tires)', 'sedan')).toEqual(['ev-sedan']);
    expect(sets('BMW', 'i3', 'hatchback')).toEqual(['small-ev']);
    expect(sets('Chrysler', 'Pacifica AWD', 'suv')).toEqual(['three-row-suv']);
    expect(sets('Chrysler', 'Pacifica AWD', 'minivan')).toEqual(['minivan']);
    expect(sets('Mercedes-Benz', 'AMG GT 53 4matic Plus', 'sedan')).toEqual(['flagship-sedan']);
    expect(sets('Mercedes-Benz', 'AMG GT 55 4matic Plus', 'coupe')).toEqual(['premium-sports-car']);
    expect(sets('Fiat', '500 X', 'suv')).toEqual(['subcompact-suv']);
    expect(sets('GMC', 'Hummer EV SUV', 'suv')).toEqual(['ev-suv']);
    expect(sets('GMC', 'Hummer EV Pickup', 'truck')).toEqual(['ev-pickup']);
    expect(sets('Lotus', 'Eletre R Performance', 'suv')).toEqual(['ev-suv']);
    expect(sets('Cadillac', 'Escalade Ext AWD', 'truck')).toEqual(['full-size-pickup']);
  });

  it('files a two-door flagship as a grand tourer', () => {
    expect(competitiveSets(car('Mercedes-Benz', 'S560'))).toEqual(['flagship-sedan']);
    expect(competitiveSets(car('Mercedes-Benz', 'S560', { bodyStyle: 'coupe' }))).toEqual([
      'grand-tourer',
    ]);
  });

  it('says who is cross-shopped', () => {
    expect(sharesCompetitiveSet(car('Toyota', 'Camry'), car('Honda', 'Accord'))).toBe(true);
    expect(sharesCompetitiveSet(car('Toyota', 'Camry'), car('Honda', 'Civic 4Dr'))).toBe(false);
    // A car in no set shares none.
    expect(sharesCompetitiveSet(car('Cadillac', 'Funeral Coach'), car('Honda', 'Accord'))).toBe(
      false,
    );
  });
});

describe('competitiveClassLabel', () => {
  it('names the class for the spec table, a pickup first for a pickup', () => {
    expect(competitiveClassLabel(car('Honda', 'CR-V AWD', { bodyStyle: 'suv' }))).toBe(
      'Compact SUV',
    );
    expect(competitiveClassLabel(car('Toyota', 'Camry'))).toBe('Midsize car');
    // Also an off-roader, but shopped as a pickup first.
    expect(competitiveClassLabel(car('Jeep', 'Gladiator 4WD', { bodyStyle: 'truck' }))).toBe(
      'Midsize pickup · Off-roader',
    );
    expect(competitiveClassLabel(car('Cadillac', 'Funeral Coach'))).toBeUndefined();
  });

  it('puts the size and price class before one that qualifies it', () => {
    // It read "Off-roader" alone.
    expect(competitiveClassLabel(car('Mercedes-Benz', 'G550', { bodyStyle: 'suv' }))).toBe(
      'Full-size luxury SUV · Off-roader',
    );
    expect(competitiveClassLabel(car('Kia', 'Sorento FWD', { bodyStyle: 'suv' }))).toBe(
      'Midsize SUV · Three-row SUV',
    );
    // Not "Sports car · Premium sports car".
    expect(competitiveClassLabel(car('Toyota', 'GR Supra', { bodyStyle: 'coupe' }))).toBe(
      'Sports car',
    );
  });
});
