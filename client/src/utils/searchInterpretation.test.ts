import { describe, expect, it } from 'vitest';
import { describeSearchInterpretation } from './searchInterpretation';

describe('describeSearchInterpretation', () => {
  it('says nothing when the search read nothing in', () => {
    expect(describeSearchInterpretation(undefined)).toEqual([]);
    expect(describeSearchInterpretation({})).toEqual([]);
  });

  it('says which words matched nothing and which were places', () => {
    expect(describeSearchInterpretation({ unmatched: ['personality'] })).toEqual([
      'Nothing on file matched “personality”, so the search went on without it.',
    ]);
    expect(describeSearchInterpretation({ places: ['ontario'] })).toEqual([
      'Places narrow no search, so “ontario” was left out: each car’s page gives costs for the province you choose.',
    ]);
    expect(describeSearchInterpretation({ places: ['toronto', 'ontario'] })).toEqual([
      'Places narrow no search, so “toronto” and “ontario” were left out: each car’s page gives costs for the province you choose.',
    ]);
  });

  it('points to the records for reliability, asked in French too', () => {
    expect(describeSearchInterpretation({ unmeasured: ['plus fiable'] })).toEqual([
      'No data on file measures “plus fiable”, so it was not used.',
      'For reliability, each car’s page lists its model year’s recalls in Canada and owner complaints to NHTSA, and each model’s page compares its years.',
    ]);
  });

  it('says the brands’ countries searched', () => {
    expect(describeSearchInterpretation({ origins: ['Japan'] })).toEqual([
      'Brand origin: Japan. That is where the brand is from, not where each car was built.',
    ]);
    expect(describeSearchInterpretation({ origins: ['Japan', 'South Korea', 'China'] })).toEqual([
      'Brand origin: Japan, South Korea and China. That is where the brand is from, not where each car was built.',
    ]);
  });

  it('names the trim words set aside, the price limit and the order', () => {
    expect(
      describeSearchInterpretation({
        ignored: ['trd', 'pro'],
        price: { max: 30000 },
        sortedBy: 'price',
        recentFrom: 2016,
      }),
    ).toEqual([
      'EPA records no trim levels, so “trd pro” was left out of the search.',
      'Estimated value under $30,000.',
      'Cheapest first by estimated value, model years 2016 and newer.',
    ]);
    expect(describeSearchInterpretation({ sortedBy: 'range', minRangeMiles: 249 })).toEqual([
      'Longest EPA range first.',
      'EPA range of at least 249 miles (401 km).',
    ]);
    expect(describeSearchInterpretation({ price: { min: 20000, max: 40000 } })).toEqual([
      'Estimated value $20,000 to $40,000.',
    ]);
    expect(
      describeSearchInterpretation({
        sortedBy: 'fuelEconomy',
        newestFrom: 2026,
        threeRow: true,
        compared: ['honda accord', 'toyota camry'],
      }),
    ).toEqual([
      'Most fuel-efficient first.',
      'Model years 2026 and newer.',
      'Minivans, passenger vans and SUVs sold with a third row, by model: EPA records no seating.',
      'Showing “honda accord” and “toyota camry” together.',
    ]);
    expect(describeSearchInterpretation({ vehicleClass: 'compact SUVs' })).toEqual([
      'Showing compact SUVs, classed by model.',
    ]);
    expect(
      describeSearchInterpretation({ unmeasured: ['best', 'reliable'], sortedBy: 'safety' }),
    ).toEqual([
      'Best NHTSA crash rating first, ties by its crash scores and the safety technology it lists; its ratings start with 2011 models.',
      'No data on file measures “best” and “reliable”, so they were not used.',
      'For reliability, each car’s page lists its model year’s recalls in Canada and owner complaints to NHTSA, and each model’s page compares its years.',
    ]);
    expect(
      describeSearchInterpretation({
        similarTo: { id: 'toyota-camry-2026', label: '2026 Toyota Camry' },
        sortedBy: 'price',
      }),
    ).toEqual([
      'Rivals of the 2026 Toyota Camry: the models shoppers compare it with, by class, size and price.',
      'Cheapest first by estimated value.',
    ]);
    expect(
      describeSearchInterpretation({
        firstCar: { minYear: 2015, minStars: 4, maxHp: 250, minMpg: 28, minWeightKg: 1248 },
        snow: true,
      }),
    ).toEqual([
      'Read as a first car, as the First car preset: 2015 or newer, 4 or more NHTSA crash-test stars, 1,248 kg or heavier (IIHS and Consumer Reports list no car under 2,750 lb for teens), 250 hp or less, 8.4 L/100 km or less.',
      'All- and four-wheel drive only, for snow: EPA records the drive, not the tires, which matter as much.',
    ]);
    expect(
      describeSearchInterpretation({
        otherYears: {
          asked: { min: 2012, max: 2012 },
          onFile: [
            { min: 1995, max: 2011 },
            { min: 2019, max: 2026 },
          ],
        },
      }),
    ).toEqual(['None on file for 2012. Showing the years that are: 1995–2011 and 2019–2026.']);
    expect(describeSearchInterpretation({ sortedBy: 'runningCost', recentFrom: 2016 })).toEqual([
      'Lowest estimated yearly running cost first: fuel, insurance, upkeep and tires, at the chosen region’s baseline, model years 2016 and newer.',
    ]);
    expect(describeSearchInterpretation({ automatedManual: true })).toEqual([
      'Automated manuals only, as EPA files them: mostly dual-clutch gearboxes (PDK, DSG), some with a single clutch.',
    ]);
    expect(describeSearchInterpretation({ mildHybrid: true })).toEqual([
      'Mild hybrids only: a 12-48 volt motor helps the engine but never drives the car, so they are listed by their fuel.',
    ]);
    expect(describeSearchInterpretation({ gasMileage: true, sortedBy: 'fuelEconomy' })).toEqual([
      'Most fuel-efficient first.',
      'Electric cars are left out: their MPGe does not compare with MPG.',
    ]);
  });

  it('names seating and doors, which EPA does not record', () => {
    expect(describeSearchInterpretation({ twoRow: true, doors: 2, twoSeater: true })).toEqual([
      'Two rows of seats: models sold with a third row are left out, by model, as EPA records no seating.',
      'Two-seaters: EPA’s two-seater class.',
      '2-door models: named so, or coupes and convertibles, as EPA records no doors.',
    ]);
  });

  it('names the generation read from a chassis code', () => {
    expect(describeSearchInterpretation({ generation: 'E46 BMW 3 Series, 1999–2006' })).toEqual([
      'Read as the E46 BMW 3 Series, 1999–2006.',
    ]);
  });

  it('names the engine position, read by model', () => {
    expect(describeSearchInterpretation({ enginePosition: 'mid' })).toEqual([
      'Mid-engined cars, by model: EPA records no engine position.',
    ]);
  });

  it('names engine layouts and what an engine name was read as', () => {
    expect(describeSearchInterpretation({ layouts: ['Flat-4', 'Flat-6'] })).toEqual([
      'Flat-4 and Flat-6 engines only: EPA records a cylinder count, so the layout comes from the engine family.',
    ]);
    expect(describeSearchInterpretation({ engineFamily: "GM's Duramax diesels" })).toEqual([
      "Read as GM's Duramax diesels.",
    ]);
  });

  it('names an engine size read from the query', () => {
    expect(describeSearchInterpretation({ engineSize: 5 })).toEqual(['5.0-litre engines only.']);
  });

  it('states fuel economy and horsepower bounds in the unit asked', () => {
    expect(
      describeSearchInterpretation({ fuelEconomy: { min: 30, unit: 'MPG' }, gasMileage: true }),
    ).toEqual([
      'EPA combined rating of 30 MPG or better (7.8 L/100 km or less); electric cars are left out.',
    ]);
    // Ratings are whole MPG: 7 L/100 km or less is 34 MPG or better.
    expect(
      describeSearchInterpretation({
        fuelEconomy: { max: 7, unit: 'L/100 km', basis: 'highway' },
        gasMileage: true,
      }),
    ).toEqual([
      'EPA highway fuel consumption of 7 L/100 km or less (34 MPG or better); electric cars are left out.',
    ]);
    // Electric cars stay when a fuel filter kept them.
    expect(describeSearchInterpretation({ fuelEconomy: { min: 100, unit: 'MPGe' } })).toEqual([
      'EPA combined rating of 100 MPGe or better.',
    ]);
    expect(describeSearchInterpretation({ horsepower: { min: 200, max: 300 } })).toEqual([
      '200 to 300 hp; cars with no rating on file are left out.',
    ]);
    expect(describeSearchInterpretation({ horsepower: { max: 150 } })).toEqual([
      '150 hp or less; cars with no rating on file are left out.',
    ]);
  });

  it('says what the most-stolen list answers, and what it cannot', () => {
    const list = {
      year: 2024,
      url: 'https://www.equiteassociation.com/top-10-most-stolen-vehicles',
    };
    expect(describeSearchInterpretation({ theft: { least: false, ...list } })).toEqual([
      'The models on Équité Association’s list of the most stolen in Canada in 2024, in its order: a count, so models with many on the road rank higher.',
    ]);
    expect(describeSearchInterpretation({ theft: { least: true, ...list } })[0]).toMatch(
      /^Left out: the 10 models .* No list ranks the least stolen/,
    );
    expect(
      describeSearchInterpretation({
        theft: {
          least: false,
          ...list,
          model: {
            label: 'Honda CR-V',
            rank: { rank: 3, of: 10, model: 'Honda CR-V', year: 2024, url: list.url },
          },
        },
      }),
    ).toEqual([
      'The Honda CR-V was the 3rd most stolen vehicle in Canada in 2024, by Équité Association’s count.',
    ]);
    expect(
      describeSearchInterpretation({
        theft: { least: false, ...list, model: { label: 'Toyota Camry', rank: null } },
      })[0],
    ).toMatch(/^The Toyota Camry is not among the 10 vehicles stolen most in Canada in 2024/);
  });
});
