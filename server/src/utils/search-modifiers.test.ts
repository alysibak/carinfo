import { describe, expect, it } from 'vitest';
import { LATEST_FULL_MODEL_YEAR } from '../config/model-years.js';
import { SEARCHED_CLASSES } from '../shared/class-names.js';
import { extractQueryModifiers } from './search-modifiers.js';

describe('extractQueryModifiers', () => {
  it('names the vehicles asked for in words the app can translate', () => {
    // The app shows "Showing compact SUVs, classed by model." from this label.
    const sizes = [
      'subcompact',
      'small',
      'compact',
      'midsize',
      'full-size',
      'heavy duty',
      'family',
    ];
    const kinds = ['car', 'sedan', 'hatchback', 'suv', 'pickup truck', 'van', ''];
    const phrases = [
      'rear wheel drive sports car',
      'fun cheap car',
      'truck that can tow',
      'muscle car',
      'pony car',
      'supercar',
      'hot hatch',
      'sport sedan',
      'sport compact',
      'sports car',
      'grand tourer',
      'off-road',
      'economy car',
      'uber car',
    ];
    const queries = [
      ...sizes.flatMap((size) => kinds.map((kind) => `${size} ${kind}`.trim())),
      ...kinds.map((kind) => `luxury ${kind}`.trim()),
      ...sizes.flatMap((size) => kinds.map((kind) => `luxury ${size} ${kind}`.trim())),
      ...phrases,
    ];
    const labels = queries.flatMap((query) => {
      const label = extractQueryModifiers(query).vehicleClass?.label;
      return label ? [label.replace(/^luxury /, '')] : [];
    });
    expect(new Set(labels).size).toBeGreaterThan(40);
    expect([...new Set(labels)].filter((label) => !SEARCHED_CLASSES.includes(label))).toEqual([]);
  });

  it('sets places aside: where the shopper is, not what they want', () => {
    // "canada" was searched as a word of a name, and emptied the search.
    expect(extractQueryModifiers('car for winter in canada')).toEqual({
      text: '',
      snow: true,
      places: ['canada'],
    });
    // "toronto" was respelt as the Sorento.
    expect(extractQueryModifiers('cheap car toronto').places).toEqual(['toronto']);
    // New Brunswick's "new" asks for no newest year, Quebec City's "city" no city car.
    const brunswick = extractQueryModifiers('suv in new brunswick');
    expect(brunswick).toMatchObject({ text: 'suv', places: ['new brunswick'] });
    expect(brunswick.newest).toBeUndefined();
    expect(extractQueryModifiers('quebec city sedan')).toEqual({
      text: 'sedan',
      places: ['quebec city'],
    });
    expect(extractQueryModifiers('hybride montréal').places).toEqual(['montréal']);
    expect(extractQueryModifiers('cars in british-columbia').places).toEqual(['british-columbia']);
    // Names on file are no places: the GMC Yukon and the Crown Victoria.
    expect(extractQueryModifiers('gmc yukon').places).toBeUndefined();
    expect(extractQueryModifiers('crown victoria').places).toBeUndefined();
    // Nor is a place inside a longer word.
    expect(extractQueryModifiers('canadaline').places).toBeUndefined();
  });

  it('reads where a brand is from, in English and French', () => {
    // "japanese suv" was searched as a name; "german" was respelt as "gran".
    expect(extractQueryModifiers('japanese suv')).toMatchObject({
      text: 'suv',
      origins: ['Japan'],
    });
    expect(extractQueryModifiers('german sedan').origins).toEqual(['Germany']);
    expect(extractQueryModifiers('made in korea')).toEqual({ text: '', origins: ['South Korea'] });
    expect(extractQueryModifiers('korean-made suv').origins).toEqual(['South Korea']);
    expect(extractQueryModifiers('cars from japan')).toEqual({ text: '', origins: ['Japan'] });
    expect(extractQueryModifiers('german brands')).toEqual({ text: '', origins: ['Germany'] });
    expect(extractQueryModifiers('berline allemande').origins).toEqual(['Germany']);
    expect(extractQueryModifiers('voiture coréenne').origins).toEqual(['South Korea']);
    expect(extractQueryModifiers('camion des états-unis').origins).toEqual(['USA']);
    expect(extractQueryModifiers('european wagon').origins).toEqual(
      expect.arrayContaining(['Germany', 'Sweden', 'Italy', 'UK']),
    );
    // British Columbia is a province, and "canadian" where the shopper is.
    expect(extractQueryModifiers('british columbia suv')).toMatchObject({
      places: ['british columbia'],
    });
    expect(extractQueryModifiers('british columbia suv').origins).toBeUndefined();
    expect(extractQueryModifiers('canadian suv').origins).toBeUndefined();
    // Suede is leather, not Sweden ("suède").
    expect(extractQueryModifiers('suede seats').origins).toBeUndefined();
  });

  it('reads years to avoid as the records, weighed', () => {
    // "years to avoid" found nothing; "worst years civic" set both words aside.
    for (const query of [
      'civic years to avoid',
      'which years to avoid on the equinox',
      'worst years for the rav4',
      'best and worst years f150',
      'best year to buy camry',
    ]) {
      expect(extractQueryModifiers(query), query).toMatchObject({
        records: true,
        yearsToAvoid: true,
      });
    }
    expect(extractQueryModifiers('civic years to avoid').text).toBe('civic');
    // Years asked for are no years to avoid.
    expect(extractQueryModifiers('civic 2015 to 2018').yearsToAvoid).toBeUndefined();
    expect(extractQueryModifiers('best suv').yearsToAvoid).toBeUndefined();
  });

  it('reads year ranges and open-ended years', () => {
    expect(extractQueryModifiers('2015-2018 accord')).toEqual({
      text: 'accord',
      year: { min: 2015, max: 2018 },
    });
    expect(extractQueryModifiers('between 2018 and 2015 civic').year).toEqual({
      min: 2015,
      max: 2018,
    });
    expect(extractQueryModifiers('rav4 2019+').year).toEqual({ min: 2019 });
    expect(extractQueryModifiers('rav4 after 2019').year).toEqual({ min: 2020 });
    expect(extractQueryModifiers('corvette before 2000').year).toEqual({ max: 1999 });
    // A lone year is left for the year parser.
    expect(extractQueryModifiers('2020 camry')).toEqual({ text: '2020 camry' });
  });

  it('reads new and used, order, gearbox, engine and seating', () => {
    expect(extractQueryModifiers('used civic')).toEqual({ text: 'civic' });
    expect(extractQueryModifiers('new camry')).toEqual({
      text: 'camry',
      newest: true,
      year: { min: LATEST_FULL_MODEL_YEAR },
    });
    expect(extractQueryModifiers('new beetle')).toEqual({ text: 'new beetle' });
    expect(extractQueryModifiers('most fuel efficient suv').sortedBy).toBe('fuelEconomy');
    expect(extractQueryModifiers('fastest car')).toEqual({ text: '', sortedBy: 'horsepower' });
    expect(extractQueryModifiers('stick shift sedan')).toEqual({
      text: 'sedan',
      transmission: ['manual'],
    });
    expect(extractQueryModifiers('v8 truck').layouts).toEqual(['V8']);
    expect(extractQueryModifiers('4 cylinder camry').cylinders).toEqual([4]);
    expect(extractQueryModifiers('7 seater')).toEqual({ text: '', threeRow: true });
    expect(extractQueryModifiers('longest range ev')).toEqual({ text: 'ev', sortedBy: 'range' });
    expect(extractQueryModifiers('ev with 300+ miles of range')).toEqual({
      text: 'ev',
      minRangeMiles: 300,
    });
    expect(extractQueryModifiers('suv 400 km range').minRangeMiles).toBe(249);
    // "i4" is a BMW, not an inline four.
    expect(extractQueryModifiers('bmw i4')).toEqual({ text: 'bmw i4' });
    expect(extractQueryModifiers('third-row suv')).toEqual({ text: 'suv', threeRow: true });
  });

  it('reads the kind of vehicle and leaves body words for the body filter', () => {
    expect(extractQueryModifiers('compact suv')).toEqual({
      text: 'suv',
      vehicleClass: { sets: ['compact-suv'], label: 'compact SUVs' },
    });
    expect(extractQueryModifiers('luxury compact suv').vehicleClass).toEqual({
      sets: ['compact-luxury-suv'],
      luxury: true,
      label: 'luxury compact SUVs',
    });
    // "compact car" takes its "car"; "sedan" stays for the body filter.
    expect(extractQueryModifiers('compact car').text).toBe('');
    expect(extractQueryModifiers('midsize sedan').text).toBe('sedan');
    expect(extractQueryModifiers('full size truck').vehicleClass?.sets).toEqual([
      'full-size-pickup',
      'ev-pickup',
    ]);
    expect(extractQueryModifiers('heavy duty truck').vehicleClass?.sets).toEqual([
      'heavy-duty-pickup',
    ]);
    expect(extractQueryModifiers('sports car').vehicleClass?.segments).toEqual([
      'sports-car',
      'supercar',
      'muscle',
    ]);
    expect(extractQueryModifiers('muscle cars').vehicleClass?.segments).toEqual(['muscle']);
    expect(extractQueryModifiers('luxury sedan').vehicleClass).toEqual({
      luxury: true,
      label: 'luxury sedans',
    });
  });

  it('keeps trim and everyday words that only look like classes', () => {
    // A Camaro "Sport Coupe", a Ram "Big Horn", an Outback "Premium".
    expect(extractQueryModifiers('camaro sport coupe').vehicleClass).toBeUndefined();
    expect(extractQueryModifiers('ram big horn').vehicleClass).toBeUndefined();
    expect(extractQueryModifiers('outback premium').vehicleClass).toBeUndefined();
    expect(extractQueryModifiers('compact suv', { classes: false })).toEqual({
      text: 'compact suv',
    });
  });

  it('drops words with no search meaning and sets aside judgements', () => {
    // "for" was read as a prefix of Ford.
    expect(extractQueryModifiers('best suv for family')).toEqual({
      text: 'suv',
      unmeasured: ['best'],
      vehicleClass: { sets: ['three-row-suv', 'midsize-suv'], label: 'family SUVs' },
    });
    expect(extractQueryModifiers('cheap reliable car').unmeasured).toEqual(['reliable']);
    expect(extractQueryModifiers('honda accord for sale near me').text).toBe('honda accord');
    // "best mpg" is an order, not a judgement; "Town and Country" keeps its "and".
    expect(extractQueryModifiers('best mpg suv').unmeasured).toBeUndefined();
    expect(extractQueryModifiers('town and country').text).toBe('town and country');
  });

  it('reads family vehicles by body and "safest" as an order', () => {
    expect(extractQueryModifiers('family van').vehicleClass).toEqual({
      sets: ['minivan'],
      label: 'family vans',
    });
    expect(extractQueryModifiers('family car')).toEqual({
      text: '',
      vehicleClass: { sets: ['midsize-car', 'large-car'], label: 'family cars' },
    });
    expect(extractQueryModifiers('safest suv').sortedBy).toBe('safety');
  });

  it('reads gas-mileage orders and phrases no data can answer', () => {
    expect(extractQueryModifiers('suv with good gas mileage')).toEqual({
      text: 'suv',
      sortedBy: 'fuelEconomy',
      gasMileage: true,
    });
    // "Most efficient" keeps EVs; "fast charging" is not a horsepower order.
    expect(extractQueryModifiers('most fuel efficient suv').gasMileage).toBeUndefined();
    expect(extractQueryModifiers('fast charging ev')).toEqual({
      text: 'ev',
      unmeasured: ['fast charging'],
    });
    expect(extractQueryModifiers('truck that can tow')).toEqual({
      text: 'truck',
      unmeasured: ['tow'],
    });
  });

  it('keeps a stop word that begins a model code', () => {
    // "is 350" read "350" and found a 350Z; "lexus is 350" found nothing.
    expect(extractQueryModifiers('lexus is 350').text).toBe('lexus is 350');
    expect(extractQueryModifiers('is f').text).toBe('is f');
    expect(extractQueryModifiers('i 4').text).toBe('i 4');
    expect(extractQueryModifiers('a 220').text).toBe('a 220');
    // A number another phrase took leaves the word a stop word.
    expect(extractQueryModifiers('i 4 cylinder sedan').text).toBe('sedan');
    expect(extractQueryModifiers('suv with a 300 mile range').text).toBe('suv');
    expect(extractQueryModifiers('is the rav4 reliable').text).toBe('rav4');
  });

  it('reads first cars, snow, and adverbs with nothing to modify', () => {
    expect(extractQueryModifiers('good first car for a teenager')).toEqual({
      text: '',
      firstCar: true,
      unmeasured: ['good'],
    });
    expect(extractQueryModifiers('suv for a new driver').firstCar).toBe(true);
    expect(extractQueryModifiers('best car for snow')).toEqual({
      text: '',
      snow: true,
      unmeasured: ['best'],
    });
    expect(extractQueryModifiers('winter truck').snow).toBe(true);
    // "most" read as a name matched a Mustang Mach-E and a Montero.
    expect(extractQueryModifiers('most reliable suv').text).toBe('suv');
    // "most powerful" is still an order.
    expect(extractQueryModifiers('most powerful suv').sortedBy).toBe('horsepower');
  });

  it('reads running-cost orders, with the kind of car inside the phrase', () => {
    expect(extractQueryModifiers('cheap to run sedan')).toMatchObject({
      text: 'sedan',
      sortedBy: 'runningCost',
    });
    // "cheapest suv to own" found nothing: "cheapest" was a price order and
    // "to own" words.
    expect(extractQueryModifiers('cheapest suv to own')).toMatchObject({
      text: 'suv',
      sortedBy: 'runningCost',
    });
    expect(extractQueryModifiers('lowest insurance car').sortedBy).toBe('runningCost');
    // "cheap" alone is still the price, read later.
    expect(extractQueryModifiers('cheap suv').sortedBy).toBeUndefined();
  });

  it('sets aside equipment, which nothing on file records', () => {
    // "suv with sunroof" and "car with apple carplay" found nothing at all.
    expect(extractQueryModifiers('suv with sunroof')).toEqual({
      text: 'suv',
      unmeasured: ['sunroof'],
    });
    expect(extractQueryModifiers('suv with leather seats and navigation')).toEqual({
      text: 'suv',
      unmeasured: ['leather seats', 'navigation'],
    });
    expect(extractQueryModifiers('car with apple carplay').unmeasured).toEqual(['apple carplay']);
    // Names that contain the words are left alone.
    expect(extractQueryModifiers('town and country').text).toBe('town and country');
    expect(extractQueryModifiers('chrysler pt cruiser').text).toBe('chrysler pt cruiser');
    expect(extractQueryModifiers('nissan leaf').text).toBe('nissan leaf');
  });

  it('sets aside words about one car for sale', () => {
    // "like new civic" was read as "new" and showed only this year's Civic.
    expect(extractQueryModifiers('like new civic')).toEqual({
      text: 'civic',
      unmeasured: ['like new'],
    });
    expect(extractQueryModifiers('one owner accident free rav4').unmeasured).toEqual([
      'one owner',
      'accident free',
    ]);
    expect(extractQueryModifiers('new civic').newest).toBe(true);
  });

  it('reads fuel economy and horsepower figures with their bounds', () => {
    expect(extractQueryModifiers('suv over 30 mpg')).toEqual({
      text: 'suv',
      fuelEconomy: { min: 30, unit: 'MPG' },
    });
    expect(extractQueryModifiers('40 mpg highway sedan')).toEqual({
      text: 'sedan',
      fuelEconomy: { min: 40, unit: 'MPG', basis: 'highway' },
    });
    expect(extractQueryModifiers('city mpg over 50').fuelEconomy).toEqual({
      min: 50,
      unit: 'MPG',
      basis: 'city',
    });
    expect(extractQueryModifiers('mpg 40').fuelEconomy).toEqual({ min: 40, unit: 'MPG' });
    expect(extractQueryModifiers('over 100 mpge').fuelEconomy).toEqual({ min: 100, unit: 'MPGe' });
    // Litres fall as economy rises: a bare figure is a ceiling. "100 km" in
    // "l/100 km" was read as a 100 km range.
    expect(extractQueryModifiers('suv under 8 l/100 km')).toEqual({
      text: 'suv',
      fuelEconomy: { max: 8, unit: 'L/100 km' },
    });
    expect(extractQueryModifiers('6,5 litres per 100 km').fuelEconomy).toEqual({
      max: 6.5,
      unit: 'L/100 km',
    });
    expect(extractQueryModifiers('fuel consumption under 7l/100km')).toEqual({
      text: '',
      fuelEconomy: { max: 7, unit: 'L/100 km' },
    });
    expect(extractQueryModifiers('low fuel consumption suv')).toEqual({
      text: 'suv',
      sortedBy: 'fuelEconomy',
      gasMileage: true,
    });

    expect(extractQueryModifiers('manual with over 300 hp')).toEqual({
      text: '',
      transmission: ['manual'],
      horsepower: { min: 300 },
    });
    expect(extractQueryModifiers('300-hp coupe').horsepower).toEqual({ min: 300 });
    expect(extractQueryModifiers('hatchback 200hp or less').horsepower).toEqual({ max: 200 });
    expect(extractQueryModifiers('between 200 and 300 horsepower').horsepower).toEqual({
      min: 200,
      max: 300,
    });
    expect(extractQueryModifiers('hp over 300').horsepower).toEqual({ min: 300 });
    expect(extractQueryModifiers('most horsepower suv')).toEqual({
      text: 'suv',
      sortedBy: 'horsepower',
    });
    // Names with numbers are not figures.
    expect(extractQueryModifiers('chrysler 300')).toEqual({ text: 'chrysler 300' });
    expect(extractQueryModifiers('mpg 2020 civic').fuelEconomy).toBeUndefined();
  });

  it('sets aside figures nothing on file records', () => {
    expect(extractQueryModifiers('0-60 under 4 seconds')).toEqual({
      text: '',
      sortedBy: 'horsepower',
      unmeasured: ['0-60 times'],
    });
    expect(extractQueryModifiers('0 to 100 km/h under 6').unmeasured).toEqual(['0-100 km/h times']);
    expect(extractQueryModifiers('truck that can tow 10,000 lbs')).toEqual({
      text: 'truck',
      unmeasured: ['towing'],
    });
    expect(extractQueryModifiers('400 lb-ft torque truck')).toEqual({
      text: 'truck',
      unmeasured: ['torque'],
    });
    expect(extractQueryModifiers('lightweight coupe')).toEqual({
      text: 'coupe',
      unmeasured: ['weight'],
    });
  });

  it('reads engine layouts and engine names', () => {
    expect(extractQueryModifiers('boxer engine')).toEqual({
      text: '',
      layouts: ['Flat-4', 'Flat-6'],
    });
    expect(extractQueryModifiers('inline 6 suv')).toEqual({ text: 'suv', layouts: ['I6'] });
    expect(extractQueryModifiers('outback h6').layouts).toEqual(['Flat-6']);
    expect(extractQueryModifiers('rotary').layouts).toEqual(['Rotary']);
    expect(extractQueryModifiers('bentley w12').layouts).toEqual(['W12']);
    expect(extractQueryModifiers('ram hemi')).toEqual({ text: 'ram', engineFamily: 'hemi' });
    expect(extractQueryModifiers('f-150 ecoboost').engineFamily).toBe('ecoboost');
    expect(extractQueryModifiers('power stroke').engineFamily).toBe('power-stroke');
    // BMW's electric cars are names. A V6 is a V6 (or a VR6), not a straight six.
    expect(extractQueryModifiers('bmw i4')).toEqual({ text: 'bmw i4' });
    expect(extractQueryModifiers('bmw i5')).toEqual({ text: 'bmw i5' });
    expect(extractQueryModifiers('v6 camry')).toEqual({ text: 'camry', layouts: ['V6', 'VR6'] });
    expect(extractQueryModifiers('6 cylinder').cylinders).toEqual([6]);
    expect(extractQueryModifiers('3 cylinder').cylinders).toEqual([3]);
  });

  it('reads an engine size, and fuels named in several words', () => {
    expect(extractQueryModifiers('f150 5.0')).toEqual({ text: 'f150', engineSize: 5 });
    expect(extractQueryModifiers('3.5 liter v6').engineSize).toBe(3.5);
    // "2.0t" asks for a turbo too.
    expect(extractQueryModifiers('audi 2.0t')).toEqual({ text: 'audi turbo', engineSize: 2 });
    // Not a name's figure, a rating, or a price.
    expect(extractQueryModifiers('x5 4.8is').engineSize).toBeUndefined();
    expect(extractQueryModifiers('4.5 stars').engineSize).toBeUndefined();
    expect(extractQueryModifiers('under 5.5k').engineSize).toBeUndefined();
    expect(extractQueryModifiers('plug in hybrid suv').text).toBe('phev suv');
    expect(extractQueryModifiers('plug-in hybrids').text).toBe('phev');
    expect(extractQueryModifiers('fuel cell car').text).toBe('fcev');
    expect(extractQueryModifiers('sedan with big trunk')).toEqual({
      text: 'sedan',
      sortedBy: 'luggage',
    });
    expect(extractQueryModifiers('most cargo space').sortedBy).toBe('luggage');
    expect(extractQueryModifiers('trunk space').sortedBy).toBe('luggage');
  });

  it('reads seats, doors and words about who rides', () => {
    expect(extractQueryModifiers('seating for 7')).toEqual({ text: '', threeRow: true });
    expect(extractQueryModifiers('seats 8').threeRow).toBe(true);
    expect(extractQueryModifiers('5 seater suv')).toEqual({ text: 'suv', twoRow: true });
    expect(extractQueryModifiers('two seater convertible')).toEqual({
      text: 'convertible',
      twoSeater: true,
    });
    expect(extractQueryModifiers('wrangler 2 door')).toEqual({ text: 'wrangler', doors: 2 });
    expect(extractQueryModifiers('four-door').doors).toBe(4);
    expect(extractQueryModifiers('work truck')).toEqual({ text: 'truck', unmeasured: ['work'] });
    expect(extractQueryModifiers('car for tall people').unmeasured).toEqual(['tall people']);
    expect(extractQueryModifiers('best car for commuting').vehicleClass?.label).toBe(
      'economy cars',
    );
  });

  it('reads where the engine sits', () => {
    expect(extractQueryModifiers('mid engine v8')).toEqual({
      text: '',
      layouts: ['V8'],
      enginePosition: 'mid',
    });
    expect(extractQueryModifiers('rear-engined sports car').enginePosition).toBe('rear');
  });

  it('reads the kind of car a use asks for', () => {
    // "track car" found the Chevrolet Tracker, "fun to drive" a Cherokee
    // "Active Drive II", "drift car" nothing.
    for (const query of ['track car', 'fun to drive', "driver's car", 'fun car']) {
      const read = extractQueryModifiers(query);
      expect(read.text, query).toBe('');
      expect(read.vehicleClass?.segments, query).toContain('sports-car');
    }
    expect(extractQueryModifiers('drift car').vehicleClass?.drive).toEqual(['RWD']);
    // No towing capacity is on file: pickups and full-size SUVs, said so.
    const tow = extractQueryModifiers('tow vehicle');
    expect(tow.vehicleClass?.sets).toContain('full-size-pickup');
    expect(tow.unmeasured).toEqual(['towing capacity']);
    expect(extractQueryModifiers('towing suv')).toEqual({ text: 'suv', unmeasured: ['towing'] });
    // Ride-hailing: cheapest to run, unless another order is asked.
    expect(extractQueryModifiers('car for uber').sortedBy).toBe('runningCost');
    expect(extractQueryModifiers('fastest car for uber').sortedBy).toBe('horsepower');
    // "road trip car" matched a Buick Roadmaster, "delivery van" found nothing,
    // and "car for long commute" a Kona "Long Range".
    expect(extractQueryModifiers('road trip car')).toEqual({ text: '', unmeasured: ['road trip'] });
    expect(extractQueryModifiers('delivery van')).toEqual({
      text: 'van',
      unmeasured: ['delivery'],
    });
    expect(extractQueryModifiers('car for long commute').text).toBe('');
  });

  it('reads the safety technology NHTSA lists, and sets aside what it does not', () => {
    expect(extractQueryModifiers('suv with collision warning')).toEqual({
      text: 'suv',
      safetyTech: { features: ['fcw'], standard: false },
    });
    expect(extractQueryModifiers('standard lane departure warning sedan').safetyTech).toEqual({
      features: ['ldw'],
      standard: true,
    });
    expect(extractQueryModifiers('civic with fcw and ldw').safetyTech?.features).toEqual([
      'fcw',
      'ldw',
    ]);
    // Lane keeping steers, and emergency braking is not in these ratings.
    expect(extractQueryModifiers('car with lane keeping assist').unmeasured).toEqual([
      'lane keeping assist',
    ]);
    expect(
      extractQueryModifiers('suv with automatic emergency braking').safetyTech,
    ).toBeUndefined();
    // "esc" is a word of its own, not the start of the Escalade ESV.
    expect(extractQueryModifiers('escalade esv').safetyTech).toBeUndefined();
  });

  it('reads a car’s problems as a request for its records', () => {
    expect(extractQueryModifiers('2017 honda cr-v problems')).toEqual({
      text: '2017 honda cr-v',
      records: true,
    });
    expect(extractQueryModifiers('rav4 known issues')).toEqual({ text: 'rav4', records: true });
    expect(extractQueryModifiers('mazda cx-5 reliability').records).toBe(true);
  });

  it('reads theft as Équité’s list: on it, or off it', () => {
    expect(extractQueryModifiers('most stolen suv')).toMatchObject({ text: 'suv', theft: 'most' });
    expect(extractQueryModifiers('ram 1500 theft')).toEqual({ text: 'ram 1500', theft: 'most' });
    expect(extractQueryModifiers('cars thieves like').theft).toBe('most');
    expect(extractQueryModifiers('least stolen suv')).toMatchObject({
      text: 'suv',
      theft: 'least',
    });
    expect(extractQueryModifiers('suv less likely to be stolen').theft).toBe('least');
    expect(extractQueryModifiers('low theft pickup').theft).toBe('least');
    expect(extractQueryModifiers('honda civic').theft).toBeUndefined();
  });

  it('reads the part a problems search names, and leaves the model to find', () => {
    const asked = extractQueryModifiers('rav4 transmission problems');
    expect(asked.records).toBe(true);
    expect(asked.problem).toBe('transmission');
    expect(asked.text.trim()).toBe('rav4');
    // Without a word for trouble, seats are seating.
    expect(extractQueryModifiers('7 seats').problem).toBeUndefined();
  });
});
