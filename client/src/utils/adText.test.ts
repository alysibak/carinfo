import { describe, expect, it } from 'vitest';
import { modelFrom, readAd, type ModelLine } from './adText';

const MAKES = [
  'Acura',
  'BMW',
  'BMW Alpina',
  'Chevrolet',
  'Dodge',
  'Ford',
  'Honda',
  'Land Rover',
  'Mercedes-Benz',
  'Nissan',
  'Ram',
  'Smart',
  'Toyota',
  'Volkswagen',
];
const NOW = new Date('2026-12-07');

describe('reading a car ad’s screenshot', () => {
  it('reads a Marketplace listing', () => {
    const text = `9:41 4G
< Marketplace
2018 Honda Civic LX Sedan
CA$16,900
Listed 3 days ago in Toronto, ON
Is this still available?
About this vehicle
Driven 82,000 km
Automatic transmission`;
    expect(readAd(text, MAKES, NOW)).toEqual({
      year: 2018,
      make: 'Honda',
      afterMake: 'Civic LX Sedan',
      price: 16900,
      km: 82000,
    });
  });

  it('reads a Kijiji listing, its VIN, and not the payment it advertises', () => {
    const text = `Kijiji Autos
Finance from $289 bi-weekly
$21,495
2019 Toyota RAV4 LE AWD
Kilometres 64,210
Transmission Automatic
VIN 2T3BFREV1KW000005`;
    expect(readAd(text, MAKES, NOW)).toMatchObject({
      year: 2019,
      make: 'Toyota',
      afterMake: 'RAV4 LE AWD',
      price: 21495,
      km: 64210,
      vin: '2T3BFREV1KW000005',
    });
  });

  it('reads an AutoTrader listing, a make in two words among them', () => {
    const text = `2016 Mercedes-Benz GLC 300 4MATIC
$24,988
+ HST
71,500 km
Stock # 12345`;
    expect(readAd(text, MAKES, NOW)).toMatchObject({
      year: 2016,
      make: 'Mercedes-Benz',
      afterMake: 'GLC 300 4MATIC',
      price: 24988,
      km: 71500,
    });
    expect(readAd('2014 Land Rover Range Rover Evoque', MAKES, NOW).make).toBe('Land Rover');
    expect(readAd('2012 Chevy Cruze', MAKES, NOW).make).toBe('Chevrolet');
  });

  it('reads French figures, the dollar sign after them', () => {
    expect(readAd('Toyota Corolla 2015\n12 500 $\n145 000 km', MAKES, NOW)).toMatchObject({
      year: 2015,
      make: 'Toyota',
      price: 12500,
      km: 145000,
    });
  });

  it('mends an O read for a zero among digits', () => {
    expect(readAd('2O17 Ford F-15O XLT\n$28,9OO\n82,0OO km', MAKES, NOW)).toMatchObject({
      year: 2017,
      make: 'Ford',
      afterMake: 'F-150 XLT',
      price: 28900,
      km: 82000,
    });
  });

  it('reads thousands of kilometres written short, and miles as kilometres', () => {
    expect(readAd('2020 Nissan Rogue · 82K km', MAKES, NOW).km).toBe(82000);
    expect(readAd('2015 Ford Escape 60,000 miles', MAKES, NOW).km).toBe(96561);
  });

  it('takes a make that is an everyday word only as a name', () => {
    const reading = readAd('2018 Nissan Rogue with smart key and ram mount', MAKES, NOW);
    expect(reading.make).toBe('Nissan');
    expect(readAd('2019 Ram 1500 Big Horn', MAKES, NOW).make).toBe('Ram');
  });

  it('gives nothing it cannot read, not a guess', () => {
    expect(readAd('Is this still available? $410/mo', MAKES, NOW)).toEqual({});
    // A year too far ahead is no model year.
    expect(readAd('Call 2031 Main St', MAKES, NOW).year).toBeUndefined();
  });
});

const LINES: ModelLine[] = [
  { name: 'Civic', path: '/models/honda/civic', first: 1995, last: 2027 },
  { name: 'Civic Type R', path: '/models/honda/civic-type-r', first: 2017, last: 2027 },
  { name: 'CR-V', path: '/models/honda/cr-v', first: 1997, last: 2027 },
  { name: 'Prologue', path: '/models/honda/prologue', first: 2024, last: 2027 },
];

describe('the model an ad names', () => {
  it('is the longest name the words after the make start with', () => {
    expect(modelFrom('Civic LX Sedan', LINES)?.name).toBe('Civic');
    expect(modelFrom('Civic Type R Touring', LINES)?.name).toBe('Civic Type R');
  });

  it('reads a name however it is spelled or spaced', () => {
    expect(modelFrom('CRV EX-L AWD', LINES)?.name).toBe('CR-V');
    expect(modelFrom('cr-v touring', LINES)?.name).toBe('CR-V');
  });

  it('is one sold in the ad’s year, and none where none fits', () => {
    expect(modelFrom('Prologue Elite', LINES, 2019)).toBeUndefined();
    expect(modelFrom('Accord Sport', LINES)).toBeUndefined();
    expect(modelFrom(undefined, LINES)).toBeUndefined();
  });
});
