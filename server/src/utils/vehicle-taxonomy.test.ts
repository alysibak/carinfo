import { describe, expect, it } from 'vitest';
import type { Car, CarSpecs } from '../types/car.types.js';
import {
  canonicalizeDisplayModel,
  classifyShoppingSegment,
  inferBodyStyle,
  resolveVehicleTaxonomy,
} from '../utils/vehicle-taxonomy.js';
import { refreshShoppingSegment } from '../utils/vehicle-taxonomy-apply.js';
import { findCar, findEnrichedCar } from '../__tests__/helpers/loadCars.js';

function minimalCar(overrides: Partial<Car> & Pick<CarSpecs, 'make' | 'model'>): Car {
  return {
    id: 'test',
    year: 2020,
    provenance: {},
    engine: { fuelType: 'gasoline' },
    fuelEconomy: { city: 25, highway: 32, combined: 28 },
    transmission: { type: 'automatic' },
    driveType: 'FWD',
    bodyStyle: 'sedan',
    ...overrides,
  };
}

describe('vehicle-taxonomy', () => {
  it('classifies shopping segments from rules', () => {
    const ev = minimalCar({ make: 'Tesla', model: 'Model 3', engine: { fuelType: 'electric' } });
    const display = canonicalizeDisplayModel(ev);
    expect(classifyShoppingSegment(ev, display, 'sedan')).toBe('ev');

    const truck = minimalCar({ make: 'Ford', model: 'F-150', bodyStyle: 'truck' });
    expect(classifyShoppingSegment(truck, truck.model, 'truck')).toBe('truck');

    const camry = findCar(
      (c) => c.make === 'Toyota' && c.model.includes('Camry') && c.year === 2020,
    );
    expect(camry).toBeDefined();
    const camryDisplay = canonicalizeDisplayModel(camry!);
    const camryBody = inferBodyStyle(camry!, camryDisplay);
    expect(classifyShoppingSegment(camry!, camryDisplay, camryBody)).toBe('mainstream');
  });

  it('corrects EPA hatchback mislabels (Golf stored as sedan)', () => {
    const golf = findCar(
      (c) => c.make === 'Volkswagen' && /^golf$/i.test(c.model) && c.bodyStyle === 'sedan',
    );
    expect(golf).toBeDefined();
    const display = canonicalizeDisplayModel(golf!);
    expect(inferBodyStyle(golf!, display)).toBe('hatchback');
  });

  it('tells a Golf from a GTI by EPA model name, not the shared trim slug', () => {
    // EPA files both under the base model "Golf/GTI", so every trim slug reads
    // "golf-gti": by the slug, Golf TDIs and 2.5-litre Golfs were GTIs.
    const vw = (model: string, displacement: number, fuelType: Car['engine']['fuelType']) =>
      canonicalizeDisplayModel(
        minimalCar({
          make: 'Volkswagen',
          model,
          trim: 'golf-gti-manual-6-spd',
          engine: { fuelType, displacement },
          bodyStyle: 'hatchback',
        }),
      );
    expect(vw('GTI', 2, 'gasoline')).toBe('Golf GTI');
    // The 2000-06 GTI 1.8T is a GTI.
    expect(vw('GTI', 1.8, 'gasoline')).toBe('Golf GTI');
    expect(vw('GTI VR6', 2.8, 'gasoline')).toBe('Golf GTI');
    expect(vw('Golf', 2, 'diesel')).toBe('Golf');
    expect(vw('Golf', 2.5, 'gasoline')).toBe('Golf');
    expect(vw('Golf', 1.8, 'gasoline')).toBe('Golf');
    // EPA's own lumped names say nothing either way.
    expect(vw('Golf III / GTI', 2, 'gasoline')).toBe('Golf');
  });

  it('reads "Touring" as a trim and keeps EPA utility classes over a "Wagon" name', () => {
    const cases: Array<[Partial<Car> & Pick<CarSpecs, 'make' | 'model'>, string]> = [
      [{ make: 'Honda', model: 'Accord Sport/Touring' }, 'sedan'],
      [{ make: 'Honda', model: 'Pilot AWD Touring/Elite/Black', bodyStyle: 'suv' }, 'suv'],
      [{ make: 'Porsche', model: '911 GT3 Touring', bodyStyle: 'coupe' }, 'coupe'],
      [{ make: 'Ford', model: 'E150 Club Wagon', bodyStyle: 'van' }, 'van'],
      [{ make: 'Ford', model: 'Windstar FWD Wagon', bodyStyle: 'minivan' }, 'minivan'],
      [{ make: 'Toyota', model: 'Land Cruiser Wagon 4WD', bodyStyle: 'suv' }, 'suv'],
      [{ make: 'Volkswagen', model: 'Jetta SportWagen' }, 'wagon'],
      [{ make: 'Mercedes-Benz', model: 'E350 Wagon' }, 'wagon'],
    ];
    for (const [car, expected] of cases) {
      expect(inferBodyStyle(minimalCar(car)), car.model).toBe(expected);
    }
  });

  it('files two-door cars EPA calls "small cars" as coupes', () => {
    // EPA's size classes made the Mustang, Camaro and Challenger sedans, so
    // the coupe filter missed them and valuation used an economy car's curve.
    const body = (make: string, model: string) =>
      inferBodyStyle(minimalCar({ make, model }), model);
    for (const [make, model] of [
      ['Ford', 'Mustang'],
      ['Chevrolet', 'Camaro'],
      ['Dodge', 'Challenger SRT'],
      ['Subaru', 'BRZ'],
      ['Toyota', 'GR 86'],
      ['Lexus', 'RC 350 AWD'],
      ['Honda', 'Civic 2Dr'],
      ['Dodge', 'Charger 2-Dr Daytona R/T AWD 18in'],
      ['Toyota', 'Supra'],
      ['Hyundai', 'Tiburon'],
      ['Mercedes-Benz', 'CLK350'],
      ['Audi', 'TT'],
    ]) {
      expect(body(make, model), `${make} ${model}`).toBe('coupe');
    }
    expect(body('Ford', 'Mustang Convertible')).toBe('convertible');
    // Not every name that starts the same way.
    expect(body('Dodge', 'Charger')).toBe('sedan');
    expect(body('Mitsubishi', 'Eclipse Cross')).toBe('sedan');
    // Five doors and MINI's hardtop are hatchbacks.
    expect(body('Honda', 'Civic 5Dr')).toBe('hatchback');
    expect(body('MINI', 'Cooper Hardtop 2 door')).toBe('hatchback');
    // A two-door SUV stays an SUV.
    expect(
      inferBodyStyle(minimalCar({ make: 'Jeep', model: 'Wrangler 2dr 4WD', bodyStyle: 'suv' })),
    ).toBe('suv');
  });

  it('reads a sedan by its name, not the slugs that repeat its base name', () => {
    // The id and trim are slugs ("ioniq-6", "yaris-manual-6-spd"): matched
    // against them, 34 Ioniq 6, Mirage G4 and Yaris iA sedans read as hatchbacks.
    const slugged = (make: string, model: string, id: string, trim?: string) =>
      inferBodyStyle(minimalCar({ make, model, id, trim }), model);
    expect(
      slugged('Hyundai', 'Ioniq 6 Long Range AWD', 'hyundai-ioniq-6-long-range-awd-2024'),
    ).toBe('sedan');
    expect(slugged('Mitsubishi', 'Mirage G4', 'mitsubishi-mirage-g4-2019', 'mirage-cvt')).toBe(
      'sedan',
    );
    expect(slugged('Toyota', 'Yaris iA', 'toyota-yaris-ia-2017', 'yaris-manual-6-spd')).toBe(
      'sedan',
    );
    // Their hatchback siblings, and the liftbacks, stay hatchbacks.
    expect(slugged('Hyundai', 'Ioniq Blue', 'hyundai-ioniq-blue-2019')).toBe('hatchback');
    expect(slugged('Mitsubishi', 'Mirage', 'mitsubishi-mirage-2019', 'mirage-cvt')).toBe(
      'hatchback',
    );
    expect(slugged('Toyota', 'Prius Prime', 'toyota-prius-prime-2021')).toBe('hatchback');
    expect(slugged('BMW', 'i3s', 'bmw-i3s-2019')).toBe('hatchback');
  });

  it('keeps a model in one body style whatever class EPA used that year', () => {
    const body = (make: string, model: string, bodyStyle: Car['bodyStyle'], vClass: string) =>
      inferBodyStyle(minimalCar({ make, model, bodyStyle, epa: { vClass } as Car['epa'] }), model);
    // EPA filed a 2015-19 Q3 as a "Compact Car", a 2023 GV60 as a "Large Car",
    // a 2025 GLC 43 Coupe as a wagon and a 2026 Purosangue as a compact car.
    expect(body('Audi', 'Q3 quattro', 'sedan', 'Compact Cars')).toBe('suv');
    expect(body('Genesis', 'GV60 PERFORMANCE', 'sedan', 'Large Cars')).toBe('suv');
    expect(body('Mercedes-Benz', 'AMG GLC43 4matic Coupe', 'wagon', 'Small Station Wagons')).toBe(
      'suv',
    );
    expect(body('Ferrari', 'Purosangue', 'sedan', 'Compact Cars')).toBe('suv');
    expect(body('Kia', 'EV6 Long Range RWD', 'wagon', 'Small Station Wagons')).toBe('suv');
    // The AMG GT four-door is a sedan; the two-door says "(coupe)".
    expect(body('Mercedes-Benz', 'AMG GT 53 4matic Plus', 'wagon', 'Small Station Wagons')).toBe(
      'sedan',
    );
    expect(body('Mercedes-Benz', 'AMG GT 63 4matic Plus (coupe)', 'coupe', 'Two Seaters')).toBe(
      'coupe',
    );
    // Raised wagons, a compact minivan and a hatchback EPA filed otherwise.
    expect(body('Volvo', 'V60 CC AWD', 'suv', 'Small Sport Utility Vehicle 4WD')).toBe('wagon');
    expect(body('Mazda', '5', 'wagon', 'Midsize Station Wagons')).toBe('minivan');
    expect(body('Suzuki', 'SX4 AWD', 'sedan', 'Subcompact Cars')).toBe('hatchback');
    expect(body('Suzuki', 'SX4 Sedan', 'sedan', 'Compact Cars')).toBe('sedan');
    // The 2025 A5 is a liftback sedan; the A5 before it a coupe.
    expect(body('Audi', 'S5', 'sedan', 'Subcompact Cars')).toBe('coupe');
    expect(
      inferBodyStyle(
        minimalCar({ make: 'Audi', model: 'S5 Sport Sedan', year: 2026, bodyStyle: 'sedan' }),
      ),
    ).toBe('sedan');
    // Every Impreza five-door since 2008 is a hatchback, whatever EPA named it;
    // the GG before it was a wagon.
    expect(body('Subaru', 'Impreza', 'wagon', 'Small Station Wagons')).toBe('hatchback');
    expect(body('Subaru', 'Impreza Wagon AWD', 'wagon', 'Small Station Wagons')).toBe('hatchback');
    expect(
      inferBodyStyle(
        minimalCar({ make: 'Subaru', model: 'Impreza Wagon AWD', year: 2005, bodyStyle: 'wagon' }),
      ),
    ).toBe('wagon');
  });

  it('reads the retro Thunderbird as the convertible it is', () => {
    const tbird = (year: number) =>
      inferBodyStyle(minimalCar({ make: 'Ford', model: 'Thunderbird', year, bodyStyle: 'coupe' }));
    expect(tbird(2004)).toBe('convertible');
    // The 1990s Thunderbird is a coupe.
    expect(tbird(1996)).toBe('coupe');
  });

  it('reads roadsters, four-door coupes and coupe-SUVs by what they are', () => {
    const body = (make: string, model: string, bodyStyle: Car['bodyStyle'], vClass?: string) =>
      inferBodyStyle(
        minimalCar({
          make,
          model,
          bodyStyle,
          epa: vClass ? ({ vClass } as Car['epa']) : undefined,
        }),
        model,
      );
    // Roadsters in EPA's two-seater class arrived as coupes.
    expect(body('Porsche', '718 Boxster', 'coupe', 'Two Seaters')).toBe('convertible');
    expect(body('Mazda', 'MX-5', 'coupe', 'Two Seaters')).toBe('convertible');
    expect(body('Honda', 'S2000', 'coupe', 'Two Seaters')).toBe('convertible');
    expect(body('BMW', 'Z4 sDrive30i', 'coupe', 'Two Seaters')).toBe('convertible');
    expect(body('Mercedes-Benz', 'SLK350', 'coupe', 'Two Seaters')).toBe('convertible');
    expect(body('BMW', 'Z4 Coupe', 'coupe', 'Two Seaters')).toBe('coupe');
    expect(body('Volkswagen', 'Eos', 'sedan', 'Subcompact Cars')).toBe('convertible');
    // Four doors, whatever the name says.
    expect(body('BMW', '430i Gran Coupe', 'coupe', 'Compact Cars')).toBe('sedan');
    expect(body('BMW', 'M8 Competition Gran Coupe', 'coupe', 'Midsize Cars')).toBe('sedan');
    // SUVs with a car's name.
    expect(body('Mercedes-Benz', 'GLC300 4matic Coupe', 'suv')).toBe('suv');
    expect(body('Porsche', 'Cayenne Turbo Coupe', 'suv')).toBe('suv');
    expect(body('Chevrolet', 'Tracker 4WD Convertible', 'suv')).toBe('suv');
    // The PT Cruiser is a car EPA files as a truck.
    expect(body('Chrysler', 'PT Cruiser Convertible', 'suv')).toBe('convertible');
    // Crossovers, hatchbacks and wagons EPA filed as something else.
    expect(body('Mazda', 'CX-3 2WD', 'sedan', 'Compact Cars')).toBe('suv');
    expect(body('Infiniti', 'EX35', 'wagon', 'Small Station Wagons')).toBe('suv');
    expect(body('Kia', 'Forte 5', 'sedan', 'Large Cars')).toBe('hatchback');
    expect(body('Volvo', 'C30 FWD', 'sedan', 'Compact Cars')).toBe('hatchback');
    expect(body('Dodge', 'Magnum AWD', 'suv')).toBe('wagon');
    expect(body('Hyundai', 'Elantra N', 'sedan', 'Midsize Cars')).toBe('sedan');
    expect(body('Ford', 'Mustang Mach 1', 'sedan', 'Subcompact Cars')).toBe('coupe');
  });

  // EPA files a car by its size, so a body its name does not say arrived wrong:
  // 1,100 listings had another car's body on their page and in the filters.
  // The bodies are Transport Canada's.
  type Row = [make: string, model: string, year: number, epa: Car['bodyStyle'], trim?: string];
  const bodyOf = ([make, model, year, bodyStyle, trim]: Row) => {
    const car = minimalCar({ make, model, year, bodyStyle, trim });
    return resolveVehicleTaxonomy(car).bodyStyle;
  };
  it.each<[Car['bodyStyle'], Row[]]>([
    [
      'coupe',
      [
        ['BMW', '330ci', 2003, 'sedan'],
        ['BMW', '328is', 1999, 'sedan'],
        ['BMW', '335cxi', 2008, 'sedan'],
        ['BMW', '850csi', 1995, 'sedan'],
        ['BMW', '135i', 2010, 'sedan'],
        ['BMW', 'M235i xDrive', 2016, 'sedan'],
        ['BMW', 'M3', 2003, 'sedan'],
        ['Toyota', 'Camry Solara', 2004, 'sedan'],
        ['Acura', '3.2CL', 2002, 'sedan'],
        ['Cadillac', 'Eldorado', 1998, 'sedan'],
        ['Chrysler', 'Sebring', 2002, 'sedan'],
        ['Dodge', 'Stratus', 2003, 'sedan'],
        ['Dodge', 'Avenger', 1998, 'sedan'],
        ['Dodge', 'Charger Daytona R/T AWD 275/40R20', 2025, 'sedan'],
        ['Mitsubishi', 'Mirage', 2002, 'sedan'],
        ['Pontiac', 'GTO', 2005, 'sedan'],
        ['Volvo', 'C70', 1999, 'sedan'],
        ['Bentley', 'Brooklands', 2009, 'sedan'],
      ],
    ],
    [
      'hatchback',
      [
        ['Nissan', 'Micra', 2017, 'sedan'],
        ['Lexus', 'CT 200h', 2014, 'sedan'],
        ['Chevrolet', 'Volt', 2017, 'sedan'],
        ['Chevrolet', 'Optra 5', 2005, 'sedan'],
        ['Volkswagen', 'Rabbit', 2008, 'sedan'],
        ['Volkswagen', 'City Golf', 2009, 'sedan'],
        ['Toyota', 'Corolla iM', 2017, 'sedan'],
        ['Mazda', '2', 2012, 'sedan'],
        ['Mazda', 'Speed 3', 2010, 'sedan'],
        ['Suzuki', 'Swift+', 2008, 'sedan'],
        ['Saab', '900SE', 1998, 'sedan'],
        ['Saab', '9-3', 2001, 'sedan'],
        ['BMW', '318ti', 1996, 'sedan'],
        ['Audi', 'A3 quattro', 2010, 'wagon'],
        ['Audi', 'A3 e-tron', 2016, 'sedan'],
        ['Pontiac', 'Vibe', 2005, 'wagon'],
        ['Pontiac', 'G3 (3-Door)', 2010, 'sedan'],
        ['Fiat', '500 L', 2015, 'wagon'],
        ['Mitsubishi', 'Mirage', 2015, 'sedan'],
        ['Nissan', 'Leaf', 2015, 'sedan'],
        ['Toyota', 'Yaris', 2019, 'sedan', 'yaris-automatic-4-spd'],
      ],
    ],
    [
      'convertible',
      [
        ['Volkswagen', 'Cabrio', 2000, 'sedan'],
        ['Fiat', '500 Cabrio', 2012, 'sedan'],
        ['Lexus', 'IS 250 C', 2014, 'sedan'],
        ['Lexus', 'SC 300/SC 430', 2002, 'sedan'],
        ['Toyota', 'MR2', 2003, 'coupe'],
        ['Rolls-Royce', 'Phantom Drophead Coupe', 2012, 'sedan'],
        ['Porsche', 'Turbo 4 911 Cab', 2004, 'sedan'],
        ['Porsche', '911 Speedster', 2019, 'coupe'],
        ['Ferrari', '296 GTS', 2024, 'coupe'],
        ['Bentley', 'Continental', 1995, 'sedan'],
      ],
    ],
    [
      'wagon',
      [
        ['Volkswagen', 'Golf Alltrack', 2018, 'wagon'],
        ['Jaguar', 'X-Type Sport Brake', 2006, 'sedan'],
        ['Porsche', 'Panamera 4 ST', 2019, 'sedan'],
        ['Porsche', 'Taycan 4S Cross Turismo', 2022, 'sedan'],
        ['Audi', 'Allroad quattro', 2004, 'suv'],
        ['Chrysler', 'PT Cruiser', 2005, 'suv'],
        ['Chevrolet', 'HHR FWD', 2008, 'suv'],
      ],
    ],
    [
      'suv',
      [
        ['Lexus', 'RX 300 4WD', 2001, 'wagon'],
        ['Acura', 'ADX AWD', 2025, 'wagon'],
        ['Nissan', 'X-Trail', 2006, 'wagon'],
        ['Mazda', 'MX-30', 2022, 'sedan'],
        ['Hyundai', 'Ioniq 5 AWD (Long Range)', 2022, 'sedan'],
        ['Nissan', 'LEAF 75kWh (18 inch alloy Wheels)', 2026, 'wagon'],
        ['Mitsubishi', 'Eclipse Sportback', 2027, 'wagon'],
        ['Suzuki', 'X-90 4WD', 1997, 'coupe'],
        ['Geo', 'Tracker Van 4x4', 1996, 'van'],
        // The first Pacifica; the minivan came in 2017.
        ['Chrysler', 'Pacifica AWD', 2005, 'suv'],
      ],
    ],
    [
      'minivan',
      [
        ['Chrysler', 'Pacifica Hybrid', 2020, 'minivan'],
        ['Toyota', 'Previa', 1996, 'van'],
        ['Isuzu', 'Oasis', 1997, 'wagon'],
      ],
    ],
    ['truck', [['Hyundai', 'Santa Cruz AWD', 2023, 'suv']]],
    [
      'sedan',
      [
        ['Lexus', 'ES 500e AWD (19 inch Wheels)', 2026, 'sedan'],
        ['BMW', 'i3 50 xDrive Sedan (20 inch Summer Tires)', 2027, 'sedan'],
        ['Mercedes-Benz', 'AMG GT 63 4dr Coupe', 2027, 'sedan'],
        ['Cadillac', 'CELESTIQ', 2025, 'wagon'],
        // Mazda's Yaris iA under Toyota's name; the hatchback has other gears.
        ['Toyota', 'Yaris', 2019, 'sedan', 'yaris-automatic-s6'],
        // The same names in other years, or beside a coupe of their own.
        ['Audi', 'A3 quattro', 2016, 'sedan'],
        ['BMW', '330i', 2003, 'sedan'],
        ['BMW', 'M3', 2016, 'sedan'],
        ['BMW', '228i xDrive Gran Coupe', 2020, 'sedan'],
        ['Bentley', 'Brooklands', 1996, 'sedan'],
        ['Chrysler', 'Sebring 4 Door', 2002, 'sedan'],
        ['Chrysler', 'Sebring', 2008, 'sedan'],
        ['Dodge', 'Avenger', 2010, 'sedan'],
        ['Honda', 'Insight', 2020, 'sedan'],
        // One listing for two bodies is left as EPA has it.
        ['BMW', '328i/328is', 1997, 'sedan'],
        ['BMW', 'M3', 1997, 'sedan'],
        ['Kia', 'Rio', 2010, 'sedan'],
        ['Mitsubishi', 'Mirage', 1999, 'sedan'],
        ['Lexus', 'IS 250/IS 250C', 2011, 'sedan'],
        ['Porsche', 'Panamera 4 E-Hybrid/Exec/ST', 2022, 'sedan'],
        // Liftbacks sold as sedans.
        ['Audi', 'A7 quattro', 2015, 'sedan'],
        ['Tesla', 'Model S', 2015, 'sedan'],
      ],
    ],
  ])('gives a %s its own body, whatever size class EPA filed it in', (body, rows) => {
    for (const row of rows) expect(bodyOf(row), `${row[2]} ${row[0]} ${row[1]}`).toBe(body);
  });

  it('names the Golf Alltrack, a raised wagon, not a plain Golf', () => {
    const alltrack = minimalCar({ make: 'Volkswagen', model: 'Golf Alltrack', year: 2018 });
    expect(canonicalizeDisplayModel(alltrack)).toBe('Golf Alltrack');
  });

  it('reads "Si" as a word, not the "SIL" trim code', () => {
    // The lean-burn Civic VX and the 2003-05 Civic Hybrid read as a 201 hp Civic Si.
    const model = (m: string, trim: string, year: number) =>
      canonicalizeDisplayModel(minimalCar({ make: 'Honda', model: m, trim, year }));
    expect(model('Civic HB VX', 'civic-sil-manual-5-spd', 1995)).not.toBe('Civic Si');
    expect(model('Civic Hybrid', 'civic-sil-ems-manual-5-spd', 2004)).not.toBe('Civic Si');
    expect(model('Civic Si', 'civic-si-manual-6-spd', 2019)).toBe('Civic Si');
  });

  it('files grand tourers and minicompact two-doors by their doors, not their size class', () => {
    // 304 Porsche 911s, every Evora and every DB11 read as sedans.
    const body = (make: string, model: string, vClass = 'Subcompact Cars') =>
      inferBodyStyle(minimalCar({ make, model, epa: { vClass } as Car['epa'] }), model);
    expect(body('Porsche', '911 Carrera', 'Minicompact Cars')).toBe('coupe');
    expect(body('Aston Martin', 'DB11 V12', 'Minicompact Cars')).toBe('coupe');
    expect(body('Nissan', 'GT-R')).toBe('coupe');
    expect(body('Bentley', 'Continental GT')).toBe('coupe');
    expect(body('Rolls-Royce', 'Wraith', 'Large Cars')).toBe('coupe');
    expect(body('Bentley', 'Continental GTC')).toBe('convertible');
    expect(body('Ferrari', 'California T', 'Minicompact Cars')).toBe('convertible');
    expect(body('Aston Martin', 'DB9 Volante', 'Minicompact Cars')).toBe('convertible');
    expect(body('Mercedes-Benz', 'AMG SL63')).toBe('convertible');
    // A Civic Type R is a hatchback; Jaguar's S-Type R is not.
    expect(body('Honda', 'Civic Type R')).toBe('hatchback');
    expect(body('Jaguar', 'S-Type R', 'Midsize Cars')).toBe('sedan');
    // MINI builds no sedans.
    expect(body('MINI', 'Cooper Countryman', 'Compact Cars')).toBe('suv');
    expect(body('MINI', 'Cooper S Clubman', 'Midsize Cars')).toBe('wagon');
    expect(body('MINI', 'Cooper (5-doors)')).toBe('hatchback');
    // Crossovers and small hatchbacks EPA files as wagons or sedans.
    expect(
      inferBodyStyle(minimalCar({ make: 'Honda', model: 'CR-V FWD', bodyStyle: 'wagon' })),
    ).toBe('suv');
    expect(
      inferBodyStyle(minimalCar({ make: 'Rolls-Royce', model: 'Cullinan', bodyStyle: 'wagon' })),
    ).toBe('suv');
    expect(inferBodyStyle(minimalCar({ make: 'BMW', model: 'X1 xDrive28i' }))).toBe('suv');
    expect(body('Chevrolet', 'Spark')).toBe('hatchback');
    expect(
      inferBodyStyle(minimalCar({ make: 'Subaru', model: 'Impreza 5-Door', bodyStyle: 'wagon' })),
    ).toBe('hatchback');
    expect(body('Hyundai', 'Ioniq 6')).toBe('sedan');
    expect(body('Mitsubishi', 'Mirage G4')).toBe('sedan');
    expect(
      inferBodyStyle(minimalCar({ make: 'Tesla', model: 'Model Y AWD', bodyStyle: 'suv' })),
    ).toBe('suv');
    // City cars in the same class are hatchbacks; four-doors stay sedans.
    expect(body('Fiat', '500', 'Minicompact Cars')).toBe('hatchback');
    expect(body('Bentley', 'Flying Spur', 'Large Cars')).toBe('sedan');
    expect(body('Aston Martin', 'Rapide S', 'Subcompact Cars')).toBe('sedan');
    // The 1995 "Spirit III/Spur III/Dawn" is a saloon, not the Dawn convertible.
    expect(body('Rolls-Royce', 'Spirit III/Spur III/Dawn', 'Large Cars')).toBe('sedan');
  });
});

describe('shopping segments', () => {
  it('re-derives a segment with the body style the car already has', () => {
    // A 2013 STI five-door: EPA's "wagon", a hatchback once normalized. Its
    // rating corrected, it read as a wagon again and so as a sport sedan.
    const sti = minimalCar({
      make: 'Subaru',
      model: 'Impreza Wagon AWD',
      year: 2013,
      variant: 'WRX STI',
      bodyStyle: 'hatchback',
      shoppingSegment: 'hot-hatch',
      driveType: 'AWD',
      engine: {
        fuelType: 'gasoline',
        displacement: 2.5,
        aspiration: 'turbocharged',
        horsepower: 305,
      },
      transmission: { type: 'manual', speeds: 6 },
    });
    expect(refreshShoppingSegment(sti).shoppingSegment).toBe('hot-hatch');
    // The horsepower still counts: 400 hp makes a coupe a muscle car.
    const mustang = minimalCar({
      make: 'Ford',
      model: 'Mustang',
      bodyStyle: 'coupe',
      shoppingSegment: 'sports-car',
      engine: { fuelType: 'gasoline', displacement: 5, cylinders: 8, horsepower: 460 },
    });
    expect(refreshShoppingSegment(mustang).shoppingSegment).toBe('muscle');
  });

  it('reads a derived trim: a Charger R/T is a sport sedan, a Challenger R/T stays muscle', () => {
    const v8 = { fuelType: 'gasoline' as const, cylinders: 8, displacement: 5.7 };
    const charger = minimalCar({ make: 'Dodge', model: 'Charger', engine: v8, variant: 'R/T' });
    expect(classifyShoppingSegment(charger, 'Charger', 'sedan')).toBe('sport-sedan');
    const challenger = minimalCar({
      make: 'Dodge',
      model: 'Challenger',
      engine: v8,
      variant: 'R/T',
      bodyStyle: 'coupe',
    });
    expect(classifyShoppingSegment(challenger, 'Challenger', 'coupe')).toBe('muscle');
    // By power alone a hot hatch is a small, everyday make's car.
    const hatch = (make: string, model: string, vClass: string) => {
      const engine = { fuelType: 'gasoline' as const, displacement: 2, horsepower: 208 };
      const car = minimalCar({ make, model, engine, epa: { vClass } as Car['epa'] });
      return classifyShoppingSegment(car, model, 'hatchback');
    };
    expect(hatch('Kia', 'Forte 5', 'Midsize Cars')).toBe('hot-hatch');
    expect(hatch('Mercedes-Benz', 'B 250 4matic', 'Midsize Cars')).toBe('luxury');
    expect(hatch('Audi', 'A3', 'Small Station Wagons')).toBe('luxury');
    expect(hatch('Chevrolet', 'Malibu Maxx', 'Large Cars')).toBe('mainstream');
    // "GT" in a name alone does not make a sport sedan.
    const elantraGt = minimalCar({ make: 'Hyundai', model: 'Elantra GT', bodyStyle: 'hatchback' });
    expect(classifyShoppingSegment(elantraGt, 'Elantra GT', 'hatchback')).not.toBe('sport-sedan');
    // The 2019+ Type R is a "Civic 5Dr" to EPA.
    const typeR = minimalCar({ make: 'Honda', model: 'Civic 5Dr', variant: 'Type R' });
    expect(classifyShoppingSegment(typeR, 'Civic', 'hatchback')).toBe('hot-hatch');
  });

  const segmentOf = (predicate: (c: Car) => boolean, label: string) => {
    const car = findEnrichedCar(predicate);
    expect(car, `${label} should exist in the corpus`).toBeDefined();
    return resolveVehicleTaxonomy(car!).shoppingSegment;
  };
  const named = (make: string, model: string, year: number) => (c: Car) =>
    c.make === make && c.model === model && c.year === year;

  it.each([
    ['Rolls-Royce', 'Phantom', 2021],
    ['Bentley', 'Continental GT', 2020],
    ['Lexus', 'LS 500', 2022],
    ['BMW', '740i', 2015],
    ['Lincoln', 'Town Car', 2008],
  ])('puts the %s %s (%i) in luxury, not sport sedan or muscle', (make, model, year) => {
    // Regression: the horsepower rule for sport sedans ran first and claimed
    // them ("Sport Sedan · Enthusiast" on a Phantom); luxury held 14 cars.
    expect(segmentOf(named(make, model, year), `${year} ${make} ${model}`)).toBe('luxury');
  });

  it.each([
    ['Audi', 'S8', 2021],
    ['BMW', 'M3', 1997],
    ['Audi', 'RS 7', 2023],
  ])('recognizes the %s %s (%i) as a sport sedan by its badge', (make, model, year) => {
    // Without a horsepower figure (the S8's was a "999 hp" placeholder, now
    // dropped) these fell to "mainstream".
    expect(segmentOf(named(make, model, year), `${year} ${make} ${model}`)).toBe('sport-sedan');
  });

  it('keeps performance flagships sporty and SUVs utility', () => {
    expect(
      segmentOf((c) => c.make === 'Mercedes-Benz' && /^S63 AMG/.test(c.model), 'S63 AMG'),
    ).toBe('sport-sedan');
    expect(
      segmentOf(
        (c) => c.make === 'Rolls-Royce' && c.model === 'Cullinan' && c.bodyStyle === 'suv',
        'Cullinan SUV',
      ),
    ).toBe('utility');
  });

  it('calls supercars supercars, not muscle cars', () => {
    const seg = (make: string, model: string, bodyStyle: Car['bodyStyle'] = 'coupe') =>
      classifyShoppingSegment(
        minimalCar({ make, model, bodyStyle, engine: { fuelType: 'gasoline', horsepower: 600 } }),
        model,
        bodyStyle,
      );
    expect(seg('Lamborghini', 'Huracan')).toBe('supercar');
    expect(seg('Ferrari', '488 Spider', 'convertible')).toBe('supercar');
    expect(seg('Audi', 'R8')).toBe('supercar');
    expect(seg('Ford', 'GT')).toBe('supercar');
    expect(seg('Ford', 'GT500')).toBe('muscle');
    // "Type R" is a Honda hot hatch, not Jaguar's F-Type R.
    expect(seg('Jaguar', 'F-Type R Coupe')).toBe('sports-car');
    expect(seg('Lamborghini', 'Urus', 'suv')).toBe('utility');
    // An "AMG" badge makes a sedan a sport sedan, not a two-door.
    expect(seg('Mercedes-Benz', 'AMG GT S')).toBe('sports-car');
  });

  it('keeps "muscle car" for American V8 pony cars', () => {
    const seg = (make: string, model: string, horsepower: number, displacement: number) =>
      classifyShoppingSegment(
        minimalCar({
          make,
          model,
          bodyStyle: 'coupe',
          engine: { fuelType: 'gasoline', horsepower, displacement },
        }),
        model,
        'coupe',
      );
    expect(seg('Ford', 'Mustang', 460, 5)).toBe('muscle');
    expect(seg('Chevrolet', 'Camaro', 455, 6.2)).toBe('muscle');
    // A 2008 Mustang GT: a 4.6-litre V8 at 300 hp.
    expect(seg('Ford', 'Mustang', 300, 4.6)).toBe('muscle');
    expect(seg('Ford', 'Mustang', 310, 2.3)).toBe('sports-car');
    // By horsepower alone these were muscle cars.
    expect(seg('Porsche', '911 Carrera S', 443, 3)).toBe('sports-car');
    expect(seg('Chevrolet', 'Corvette', 495, 6.2)).toBe('sports-car');
    expect(seg('Nissan', 'GT-R', 565, 3.8)).toBe('sports-car');
    expect(seg('BMW', 'M4 Coupe', 473, 3)).toBe('sports-car');
  });

  it('tells sports cars from luxury coupes and family coupes', () => {
    const seg = (make: string, model: string, horsepower: number, displacement = 2) =>
      classifyShoppingSegment(
        minimalCar({
          make,
          model,
          bodyStyle: 'coupe',
          engine: { fuelType: 'gasoline', horsepower, displacement },
        }),
        model,
        'coupe',
      );
    // A Miata is a sports car at 155 hp; a smart fortwo was one at 70.
    expect(seg('Mazda', 'MX-5', 155)).toBe('sports-car');
    expect(seg('smart', 'fortwo coupe', 70, 1)).toBe('mainstream');
    expect(seg('Honda', 'Accord Coupe', 278, 3.5)).toBe('mainstream');
    expect(seg('BMW', '430i Coupe', 248)).toBe('luxury');
    expect(seg('Mercedes-Benz', 'E350 Coupe', 302, 3.5)).toBe('luxury');
    expect(seg('Lexus', 'LC 500', 471, 5)).toBe('sports-car');
    expect(seg('Mercedes-Benz', 'CL600', 510, 5.5)).toBe('luxury');
  });

  it("does not read a four-door hybrid's system output as a sporting engine", () => {
    const hybrid = (make: string, model: string, hp: number, body: Car['bodyStyle']) =>
      classifyShoppingSegment(
        minimalCar({
          make,
          model,
          bodyStyle: body,
          engine: { fuelType: 'hybrid', horsepower: hp, displacement: 2 },
        }),
        model,
        body,
      );
    // 194 hp made the Prius a sport compact.
    expect(hybrid('Toyota', 'Prius', 194, 'hatchback')).toBe('mainstream');
    expect(hybrid('Honda', 'Civic 5Dr', 200, 'hatchback')).toBe('mainstream');
    // A luxury make's sporting sedan keeps its place.
    expect(hybrid('Porsche', 'Panamera 4 E-Hybrid', 455, 'sedan')).toBe('sport-sedan');
  });

  it('keeps everyday compact hatchbacks out of the sport compacts', () => {
    const hatch = (make: string, model: string, hp: number, turbo = false) =>
      classifyShoppingSegment(
        minimalCar({
          make,
          model,
          bodyStyle: 'hatchback',
          engine: {
            fuelType: 'gasoline',
            horsepower: hp,
            displacement: 1.6,
            ...(turbo ? { aspiration: 'turbocharged' as const } : {}),
          },
        }),
        model,
        'hatchback',
      );
    // 150 hp made a Soul, a Corolla and a Golf sport compacts.
    expect(hatch('Kia', 'Soul', 164)).toBe('mainstream');
    expect(hatch('Toyota', 'Corolla Hatchback', 169)).toBe('mainstream');
    expect(hatch('Volkswagen', 'Golf', 170, true)).toBe('mainstream');
    expect(hatch('Hyundai', 'Veloster', 201, true)).toBe('sport-compact');
    expect(hatch('Fiat', '500 Abarth', 160, true)).toBe('hot-hatch');
  });

  it('does not call a V6 family sedan a sport sedan', () => {
    const seg = (make: string, model: string, horsepower: number, displacement: number) =>
      classifyShoppingSegment(
        minimalCar({ make, model, engine: { fuelType: 'gasoline', horsepower, displacement } }),
        model,
        'sedan',
      );
    // 490 V6 Camrys, Accords, Impalas and Chargers were "sport sedans".
    expect(seg('Toyota', 'Camry', 301, 3.5)).toBe('mainstream');
    expect(seg('Chevrolet', 'Impala', 305, 3.6)).toBe('mainstream');
    expect(seg('Lexus', 'ES 350', 302, 3.5)).toBe('luxury');
    // A turbo, or real output per litre, still makes one.
    const wrx = minimalCar({
      make: 'Subaru',
      model: 'Legacy',
      engine: {
        fuelType: 'gasoline',
        horsepower: 260,
        displacement: 2.4,
        aspiration: 'turbocharged',
      },
    });
    expect(classifyShoppingSegment(wrx, 'Legacy', 'sedan')).toBe('sport-sedan');
    expect(seg('Lexus', 'IS 350', 311, 3.5)).toBe('sport-sedan');
    // A C300 or an A4 is a luxury car, whatever it is worth today.
    expect(seg('Mercedes-Benz', 'C300', 241, 2)).toBe('luxury');
  });

  it('leaves badge-named coupes to the sports-car / muscle split', () => {
    const seg = segmentOf(named('BMW', 'M4 Coupe', 2019), '2019 BMW M4 Coupe');
    expect(['sports-car', 'muscle']).toContain(seg);
  });
});
