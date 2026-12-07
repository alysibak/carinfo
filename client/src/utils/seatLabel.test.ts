import { describe, expect, it } from 'vitest';
import { canonical, dateIn, expired, readSeatLabel, seatModelFrom } from './seatLabel';

const MAKES = ['Britax', 'Chicco', 'Diono', 'Evenflo', 'Graco', 'Maxi-Cosi', 'Safety 1st'];
const NOW = new Date('2026-12-07T12:00:00Z');

describe('reading a car seat’s label', () => {
  it('reads a bilingual Graco label', () => {
    const text = `GRACO
SnugRide SnugLock 35
Model No./No. de modèle: 1963822
Date of Manufacture/Date de fabrication: 2021/05/12
DO NOT USE THIS CHILD RESTRAINT AFTER 2028/05/12
NE PAS UTILISER APRÈS 2028/05/12`;
    expect(readSeatLabel(text, MAKES, NOW)).toEqual({
      make: 'Graco',
      numbers: ['1963822'],
      made: { year: 2021, month: 5, day: 12 },
      expires: { year: 2028, month: 5, day: 12 },
    });
  });

  it('reads an expiry given as years from the date the seat was made', () => {
    const text = `Britax Marathon ClickTight
Model Number: E1A265Q
Do not use this child restraint after 10 years from the date of manufacture.
Date of manufacture: 03/15/2020`;
    const label = readSeatLabel(text, MAKES, NOW);
    expect(label.numbers[0]).toBe('E1A265Q');
    expect(label.made).toEqual({ year: 2020, month: 3, day: 15 });
    expect(label.expires).toEqual({ year: 2030, month: 3, day: 15 });
  });

  it('reads a maker written two ways, and a French label', () => {
    expect(readSeatLabel('MAXI COSI Pria 85 Modèle n° CC229', MAKES, NOW).make).toBe('Maxi-Cosi');
    const french = readSeatLabel(
      'Evenflo Modèle: 34711700 Fabriqué le 12 MAI 2019 Date d’expiration: 12 MAI 2027',
      MAKES,
      NOW,
    );
    expect(french).toMatchObject({
      make: 'Evenflo',
      numbers: ['34711700'],
      made: { year: 2019, month: 5, day: 12 },
      expires: { year: 2027, month: 5, day: 12 },
    });
  });

  it('reads dates every way labels write them', () => {
    expect(dateIn(' 2021-05-12', NOW)).toEqual({ year: 2021, month: 5, day: 12 });
    expect(dateIn(' 25/05/2021', NOW)).toEqual({ year: 2021, month: 5, day: 25 });
    expect(dateIn(' MAY 12, 2021', NOW)).toEqual({ year: 2021, month: 5, day: 12 });
    expect(dateIn(' 2021 MAY 12', NOW)).toEqual({ year: 2021, month: 5, day: 12 });
    expect(dateIn(' 2021/05', NOW)).toEqual({ year: 2021, month: 5 });
    expect(dateIn(' Lot 12345', NOW)).toBeUndefined();
  });

  it('says whether a seat is past its date, to the last day of the month where no day is given', () => {
    expect(expired({ year: 2026, month: 12, day: 6 }, NOW)).toBe(true);
    expect(expired({ year: 2026, month: 12, day: 7 }, NOW)).toBe(false);
    expect(expired({ year: 2026, month: 12 }, NOW)).toBe(false);
    expect(expired({ year: 2026, month: 11 }, NOW)).toBe(true);
  });
});

const MODELS = [
  { name: '8442LMELCA', path: '/car-seats/graco/8442lmelca', recalls: 1 },
  {
    name: 'Snugride Click Connect 35',
    path: '/car-seats/graco/snugride-click-connect-35',
    recalls: 2,
  },
  { name: 'Snugride', path: '/car-seats/graco/snugride', recalls: 1 },
];

describe('the seat model a label names', () => {
  it('is the one its model number names, however it was read', () => {
    expect(canonical('B442-LMELCA')).toBe(canonical('8442LMELCA'));
    const label = { numbers: ['B442LMELCA'] };
    expect(seatModelFrom(label, '', MODELS)?.name).toBe('8442LMELCA');
  });

  it('else the longest model name in its words', () => {
    const label = { numbers: ['12345678'] };
    expect(
      seatModelFrom(label, 'GRACO SNUGRIDE CLICK CONNECT 35 infant car seat', MODELS)?.name,
    ).toBe('Snugride Click Connect 35');
    expect(seatModelFrom({ numbers: [] }, 'A seat by another maker', MODELS)).toBeUndefined();
  });
});
