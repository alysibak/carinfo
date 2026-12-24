import { describe, expect, it } from 'vitest';
import {
  GENERATIONS_THROUGH,
  generationOf,
  generationOfYear,
  generationRuns,
  readGeneration,
} from './generations.js';

const car = (make: string, model: string, year: number, displacement?: number) => ({
  make,
  model,
  year,
  engine: { displacement },
});

describe('readGeneration', () => {
  it('reads a chassis code beside the model', () => {
    // "e46 m3" and "mk7 gti" found nothing; "c7 corvette" found a 2026 C8.
    expect(readGeneration('e46 m3')).toMatchObject({
      text: 'm3',
      year: { min: 1999, max: 2006 },
      label: 'E46 BMW 3 Series, 1999–2006',
    });
    expect(readGeneration('c7 corvette')?.year).toEqual({ min: 2014, max: 2019 });
    expect(readGeneration('mk7 gti')?.year).toEqual({ min: 2015, max: 2021 });
    // The same code in two lines goes to the one named: a Mk4 Supra, not a Golf.
    expect(readGeneration('mk4 supra')?.year).toEqual({ min: 1993, max: 1998 });
    expect(readGeneration('mk7.5 golf r')?.text).toBe('golf r');
  });

  it('names the line when a code stands alone', () => {
    expect(readGeneration('e46')).toMatchObject({ text: 'bmw 3 series', words: ['e46'] });
    expect(readGeneration('fk8')).toMatchObject({
      text: 'honda civic type r',
      label: 'FK8 Honda Civic Type R, 2017–2021',
    });
    expect(readGeneration('jl')?.text).toBe('jeep wrangler');
    // A trim beside a code is that line's trim: "wk2 srt" is a Grand Cherokee SRT.
    expect(readGeneration('wk2 srt')?.text).toBe('jeep grand cherokee srt');
  });

  it('leaves codes that name something else alone', () => {
    const namesAVehicle = (words: string) => /^(?:s550|mercedes|g80)$/.test(words);
    // The Mercedes S550 is a model; with "mustang" it is the S550 Mustang.
    expect(readGeneration('s550', namesAVehicle)).toBeNull();
    expect(readGeneration('s550 mustang', namesAVehicle)?.year).toEqual({ min: 2015, max: 2023 });
    // "mercedes e53" is an AMG, not the E53 X5.
    expect(readGeneration('mercedes e53', namesAVehicle)).toBeNull();
    expect(readGeneration('g80', namesAVehicle)).toBeNull();
    // Two letters alone say too little ("na", "c8"), and "mk7" alone is a Golf or a Jetta.
    expect(readGeneration('na')).toBeNull();
    expect(readGeneration('c8')).toBeNull();
    expect(readGeneration('mk7')).toBeNull();
    // E85 alone is ethanol, with a Z4 the first Z4.
    expect(readGeneration('e85')).toBeNull();
    expect(readGeneration('e85 z4')?.year).toEqual({ min: 2003, max: 2008 });
  });

  it('reads a generation by number', () => {
    expect(readGeneration('2nd gen tacoma')).toMatchObject({
      text: 'tacoma',
      year: { min: 2005, max: 2015 },
      label: '2nd-generation Toyota Tacoma, 2005–2015',
    });
    expect(readGeneration('third generation prius')?.year).toEqual({ min: 2010, max: 2015 });
    expect(readGeneration('gen 4 4runner')?.year).toEqual({ min: 2003, max: 2009 });
    // The one on sale runs on: it read "2022–2027", as if it ended there.
    expect(readGeneration('11th gen civic')?.label).toBe('11th-generation Honda Civic, 2022 on');
    // A number the line never had reads as nothing.
    expect(readGeneration('gen 9 tacoma')).toBeNull();
  });

  it('reads nicknames', () => {
    expect(readGeneration('new edge mustang')?.year).toEqual({ min: 1999, max: 2004 });
    expect(readGeneration('bugeye wrx')?.year).toEqual({ min: 2002, max: 2003 });
  });

  it('leaves the end open for the one on sale', () => {
    // It ended at the newest year on file, and a car of the year after was not found.
    expect(readGeneration('c8 corvette')?.year).toEqual({ min: 2020 });
    expect(readGeneration('11th gen civic')?.year).toEqual({ min: 2022 });
    // The GR Supra ended with 2026, and the 3 Series changed for 2027.
    expect(readGeneration('a90 supra')?.year).toEqual({ min: 2020, max: 2026 });
    expect(readGeneration('g20')).toMatchObject({
      text: 'bmw 3 series',
      year: { min: 2019, max: 2026 },
    });
  });

  it('gives an M car its own code and years', () => {
    // They stood under the 3 Series: "f80" read as every 3 Series of 2012–2019.
    expect(readGeneration('f80')).toMatchObject({
      text: 'bmw m3',
      year: { min: 2015, max: 2018 },
      label: 'F80 BMW M3, 2015–2018',
    });
    expect(readGeneration('f90 m5')).toMatchObject({ text: 'm5', year: { min: 2018, max: 2023 } });
    // A code both share is the 3 Series by itself.
    expect(readGeneration('e90')).toMatchObject({ text: 'bmw 3 series' });
  });
});

describe('generationOf', () => {
  it('places a car in its generation for its page', () => {
    expect(generationOf(car('BMW', '330i', 2003))).toBe('E46 · 4th generation (1999–2006)');
    expect(generationOf(car('BMW', 'M340i xDrive Sedan', 2021))).toBe(
      'G20 · 7th generation (2019–2026)',
    );
    expect(generationOf(car('Mercedes-Benz', 'C63 AMG', 2012))).toBe('W204 (2008–2014)');
    expect(generationOf(car('Mercedes-Benz', 'S63 AMG', 2012))).toBe('W221 (2007–2013)');
    expect(generationOf(car('Toyota', 'Tacoma 4WD', 2010))).toBe('2nd generation (2005–2015)');
    expect(generationOf(car('Mazda', '3 5-Door', 2016))).toBe('BM · 3rd generation (2014–2018)');
    expect(generationOf(car('Ford', 'Mustang Mach 1', 2021))).toBe(
      'S550 · 6th generation (2015–2023)',
    );
    // From 2012 the plain Impreza was a new car and the WRX still the old one.
    expect(generationOf(car('Subaru', 'Impreza AWD', 2012))).toBe('GJ (2012–2016)');
    expect(generationOf({ ...car('Subaru', 'Impreza AWD', 2012), variant: 'WRX' })).toBe(
      'GR (2008–2014)',
    );
  });

  it('says nothing of a car that only has the name', () => {
    expect(generationOf(car('Volvo', 'C70', 2010))).toBeUndefined();
    expect(generationOf(car('Porsche', 'Carrera GT', 2004))).toBeUndefined();
    expect(generationOf(car('Porsche', 'Cayenne Turbo', 2010))).toBeUndefined();
    expect(generationOf(car('Ford', 'Mustang Mach-E AWD', 2022))).toBeUndefined();
    // Cars of their own, which never changed with the one they are named after.
    expect(generationOf(car('Toyota', 'Grand Highlander AWD LE/XLE', 2024))).toBeUndefined();
    expect(generationOf(car('Toyota', 'Prius c', 2016))).toBeUndefined();
  });

  it('knows the old one sold on beside the new one', () => {
    // Each was called the new one: the Ram Classic a "5th generation" truck.
    for (const [make, model, year, label] of [
      ['Ram', '1500 Classic 4WD', 2021, 'DS · 4th generation (2009–2024)'],
      ['Ram', '1500 4WD', 2021, 'DT · 5th generation (2019 on)'],
      ['Chevrolet', 'Silverado LD C15 2WD', 2019, 'K2XX · 3rd generation (2014–2019)'],
      ['GMC', 'Sierra LTD K15 4WD', 2019, 'K2XX · 3rd generation (2014–2019)'],
      ['Chevrolet', 'Silverado Classic 1500 4WD', 2007, 'GMT800 · 1st generation (1999–2007)'],
      ['Jeep', 'Grand Cherokee WK 4WD', 2022, 'WK2 · 4th generation (2011–2022)'],
      ['Volkswagen', 'City Golf', 2008, 'Mk4 · 4th generation (1999–2010)'],
      ['Mercedes-Benz', 'C300 4matic Coupe', 2022, 'W205 (2015–2023)'],
      ['Mercedes-Benz', 'C300 4matic', 2022, 'W206 (2022 on)'],
      ['Lexus', 'IS F', 2014, 'XE20 · 2nd generation (2006–2015)'],
      ['Toyota', 'RAV4 EV', 2013, 'XA30 · 3rd generation (2006–2014)'],
      ['BMW', 'M3 Sedan', 2027, 'G80 (2021 on)'],
      ['BMW', '330 xDrive Sedan', 2027, 'G50 · 8th generation (2027 on)'],
    ] as const) {
      expect(generationOf(car(make, model, year)), `${year} ${make} ${model}`).toBe(label);
    }
  });

  it('knows the new one sold ahead of the rest', () => {
    expect(generationOf(car('Jeep', 'Grand Cherokee L 4WD', 2021))).toBe(
      'WL · 5th generation (2021 on)',
    );
    expect(generationOf(car('Toyota', 'Corolla Hatchback', 2019))).toBe(
      'E210 · 12th generation (2019 on)',
    );
  });

  it('tells the two of a changeover year by name and engine', () => {
    for (const [make, model, year, litres, label] of [
      ['BMW', '330i', 2006, 3, 'E90 · 5th generation (2006–2013)'],
      ['BMW', '330ci Convertible', 2006, 3, 'E46 · 4th generation (1999–2006)'],
      ['BMW', '328i', 2012, 2, 'F30 · 6th generation (2012–2019)'],
      ['BMW', '328i Coupe', 2012, 3, 'E90 · 5th generation (2006–2013)'],
      ['Jeep', 'New Wrangler 4WD', 2018, 3.6, 'JL (2018 on)'],
      ['Jeep', 'Wrangler 4WD', 2018, 3.6, 'JK (2007–2018)'],
      ['Audi', 'A4 quattro', 2005, 1.8, 'B6 (2002–2005)'],
      ['Audi', 'A4 quattro', 2005, 2, 'B7 (2005–2009)'],
      ['Volkswagen', 'Golf GTI', 2006, 1.8, 'Mk4 · 4th generation (1999–2006)'],
      ['Volkswagen', 'Golf GTI', 2006, 2, 'Mk5 · 5th generation (2006–2009)'],
      ['Chevrolet', 'Tahoe 1500 4WD', 2000, 5.7, 'GMT400 (1992–2000)'],
      ['Chevrolet', 'Tahoe 1500 4WD', 2000, 5.3, 'GMT800 (2000–2006)'],
      ['Porsche', 'Turbo 4 911 Turbo', 2005, 3.6, '996 (1999–2005)'],
      ['Porsche', 'New 911 Carrera', 2012, 3.4, '991 (2012–2019)'],
    ] as const) {
      const name = `${year} ${make} ${model} ${litres} L`;
      expect(generationOf(car(make, model, year, litres)), name).toBe(label);
    }
    // Where neither tells, it says nothing: both 2004 F-150s had the 4.6 L V8.
    expect(generationOf(car('Ford', 'F150 Pickup 4WD', 2004, 4.6))).toBeUndefined();
  });

  it('names none for a year the list was not checked against', () => {
    // A 2028 may be a new generation: it was called the one of 2027.
    expect(generationOf(car('Honda', 'Civic 4Dr', GENERATIONS_THROUGH))).toBe(
      'FE · 11th generation (2022 on)',
    );
    expect(generationOf(car('Honda', 'Civic 4Dr', GENERATIONS_THROUGH + 1))).toBeUndefined();
  });
});

describe('a model’s years', () => {
  it('gives a year the generation of its cars, less any apart', () => {
    const coupe = car('Mercedes-Benz', 'S560 4matic Coupe', 2021);
    const sedan = car('Mercedes-Benz', 'S500 4matic', 2021);
    expect(generationOfYear(coupe, [coupe, sedan])).toBe('W223 (2021 on)');
    // An M3's page has only M3s.
    const m3 = car('BMW', 'M3', 2016);
    expect(generationOfYear(m3, [m3])).toBe('F80 (2015–2018)');
    // Both F-150s of 2004, and no telling which: none.
    const [old, either] = [4.2, 5.4].map((litres) => car('Ford', 'F150 Pickup 2WD', 2004, litres));
    expect(generationOfYear(old, [old, either])).toBeUndefined();
  });

  it('starts a generation in the year it shares with the one before', () => {
    expect(
      generationRuns([
        { year: 2006, generation: 'P221 · 11th generation (2004–2008)' },
        { year: 2005, generation: 'P221 · 11th generation (2004–2008)' },
        { year: 2004 },
        { year: 2003, generation: 'PN96 · 10th generation (1997–2004)' },
      ]),
    ).toEqual([
      { label: 'P221 · 11th generation (2004–2008)', from: 2004, to: 2006 },
      { label: 'PN96 · 10th generation (1997–2004)', from: 2003, to: 2003 },
    ]);
    // One run across years off sale: the GT-R skipped 2022.
    const r35 = 'R35 (2009–2024)';
    expect(
      generationRuns([
        { year: 2023, generation: r35 },
        { year: 2021, generation: r35 },
      ]),
    ).toEqual([{ label: r35, from: 2021, to: 2023 }]);
  });
});
