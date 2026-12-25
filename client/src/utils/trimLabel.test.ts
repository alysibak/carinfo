import { displayModelConfigRemainder } from '@carinfo/shared/vehicle-labels';
import { describe, expect, it } from 'vitest';
import { applyLocale } from '../i18n';
import fr from '../i18n/fr';
import {
  displayConfigNotes,
  displayConfigSubtitle,
  displayModelFamilyLabel,
  displayModelLabel,
  displayNameTrim,
  displayTrimLabel,
  displayVehicleTitle,
  formatTransmissionLabel,
} from './trimLabel';

const label = (model: string, trim: string) => displayTrimLabel({ model, trim });

describe('displayVehicleTitle / model family', () => {
  const mazda3 = {
    year: 2026,
    make: 'Mazda',
    model: '3 4-Door',
    trim: 'base',
    engine: { fuelType: 'gasoline' as const },
  };

  it('keeps short model families in the primary title', () => {
    expect(displayModelFamilyLabel(mazda3)).toBe('3');
    expect(displayVehicleTitle(mazda3)).toBe('2026 Mazda 3');
    expect(displayModelConfigRemainder(mazda3)).toBe('4-Door');
  });

  it('leaves EPA’s powertrain codes out of the title', () => {
    const camry = { ...mazda3, make: 'Toyota', model: 'Camry HEV FF' };
    expect(displayVehicleTitle(camry)).toBe('2026 Toyota Camry');
    const defender = { ...mazda3, make: 'Land Rover', model: 'Defender 110 MHEV' };
    expect(displayVehicleTitle(defender)).toBe('2026 Land Rover Defender 110');
    // A name that is the code itself keeps it.
    const ff = { ...mazda3, make: 'Ferrari', model: 'FF', year: 2014 };
    expect(displayVehicleTitle(ff)).toBe('2014 Ferrari FF');
    // A version's name says them in words: "HEV" is a hybrid, "FF" its front drive.
    expect(displayModelLabel({ ...camry, model: 'Camry HEV FF LE' })).toBe('Camry Hybrid LE');
    expect(displayModelLabel({ ...camry, model: 'Camry HEV AWD XSE' })).toBe(
      'Camry Hybrid AWD XSE',
    );
    expect(displayModelLabel(ff)).toBe('FF');
  });

  it('adds a trim EPA leaves out of the name, once', () => {
    const civic = { ...mazda3, make: 'Honda', model: 'Civic 5Dr', year: 2020, variant: 'Type R' };
    expect(displayVehicleTitle(civic)).toBe('2020 Honda Civic Type R');
    const srt = { ...mazda3, make: 'Dodge', model: 'Challenger SRT', variant: 'Hellcat' };
    expect(displayVehicleTitle(srt)).toBe('2026 Dodge Challenger SRT Hellcat');
    // Lists and compare columns tell the trims apart too, and the card
    // subtitle does not repeat the trim the title already shows.
    const mustang = { ...mazda3, make: 'Ford', model: 'Mustang', variant: 'GT' };
    expect(displayModelLabel(mustang)).toBe('Mustang GT');
    expect(displayModelLabel({ ...mustang, variant: undefined })).toBe('Mustang');
    expect(displayModelConfigRemainder(civic)).toBeNull();
    // Named by EPA, but past the point where the family label stops.
    const named = { ...mazda3, make: 'Honda', model: 'Civic Type R', year: 2018 };
    expect(displayVehicleTitle(named)).toBe('2018 Honda Civic Type R');
    // Already in the family name: not repeated.
    const gt = { ...mazda3, make: 'Ford', model: 'Mustang GT', variant: 'GT' };
    expect(displayVehicleTitle(gt)).toBe('2026 Ford Mustang GT');
  });

  it('takes configuration notes out of the name and puts them under it', () => {
    const car = (model: string) => ({
      ...mazda3,
      make: 'BMW',
      model,
      trim: 'base',
      transmission: { type: 'automatic' as const, description: 'Automatic (A1)' },
    });
    const i4 = car('i4 eDrive40 Gran Coupe (19 inch Wheels)');
    expect(displayVehicleTitle(i4)).toBe('2026 BMW i4 eDrive40 Gran Coupe');
    expect(displayModelLabel(i4)).toBe('i4 eDrive40 Gran Coupe');
    expect(displayConfigNotes(i4)).toEqual(['19-inch wheels']);
    expect(displayConfigSubtitle(i4)).toMatch(/^19-inch wheels · /);
    expect(displayConfigNotes(car('R1T Dual Large (22in)'))).toEqual(['22-inch wheels']);
    expect(displayConfigNotes(car('LEAF 75kWh (18 inch steel Wheels)'))).toEqual([
      '18-inch steel wheels',
    ]);
    expect(displayModelLabel(car('Air G Touring XR AWD with19 inch wheels'))).toBe(
      'Air G Touring XR',
    );
    // It left a dangling "w/".
    expect(displayModelLabel(car('Air Dream R AWD w/19 inch wheels'))).toBe('Air Dream R');
    expect(displayConfigNotes(car('Air Dream R AWD w/19 inch wheels'))).toEqual(['19-inch wheels']);
    expect(displayModelLabel(car('Gravity GT w/20F21R wheels (2R)'))).toBe('Gravity GT');
    expect(displayConfigNotes(car('Gravity GT w/20F21R wheels (2R)'))).toEqual([
      '20-inch front, 21-inch rear wheels',
      'Two rows of seats',
    ]);
    expect(displayConfigNotes(car('Gravity Dream w/22F23R wheels (3R)'))).toEqual([
      '22-inch front, 23-inch rear wheels',
      'Three rows of seats',
    ]);
    const taycan = car('Taycan 4S Perf Battery Plus 19in All-Season (M+S)');
    expect(displayModelLabel(taycan)).toBe('Taycan 4S Perf Battery Plus');
    expect(displayConfigNotes(taycan)).toEqual(['19-inch wheels, all-season tires']);
    expect(displayModelLabel(car('i3 REX (94 Amp-hour battery)'))).toBe('i3 REX');
    expect(displayConfigNotes(car('i3 REX (94 Amp-hour battery)'))).toEqual(['94 Ah battery']);
    // EPA test modes and stop-start say nothing about the car.
    expect(displayModelLabel(car('Sentra (3-mode)'))).toBe('Sentra');
    expect(displayModelLabel(car('Elantra w/Stop-Start'))).toBe('Elantra');
    expect(displayConfigNotes(car('Sentra (3-mode)'))).toEqual([]);
    expect(displayModelLabel(car('Silverado Mud Terrain Tires 4WD'))).toBe('Silverado');
    // Battery modules, chargers and tire sizes are the configuration, not the name.
    const ev = car('Silverado EV 24-mod battery, 19kW 6-mode charger');
    expect(displayModelLabel(ev)).toBe('Silverado EV');
    expect(displayConfigNotes(ev)).toEqual(['24-module battery', '19 kW onboard charger']);
    expect(displayModelLabel(car('OPTIQ AWD V SERIES 11 kW Charger 15 modes'))).not.toMatch(/kW/);
    const daytona = car('Charger Daytona Scat Pack AWD 325/35ZR20 Rear A/S');
    expect(displayModelLabel(daytona)).toBe('Charger Daytona Scat Pack');
    expect(displayConfigNotes(daytona)).toEqual(['325/35ZR20 rear tires', 'All-season tires']);
    expect(displayConfigNotes(car('Charger 2-Dr Daytona R/T AWD 20in Goodyear'))).toEqual([
      '20-inch wheels, Goodyear tires',
    ]);
    expect(displayConfigNotes(car('Charger 2-Dr Daytona R/T AWD 18in'))).toEqual([
      '18-inch wheels',
    ]);
    // Not a wheel size.
    expect(displayModelLabel(car('Optima (2006 New Model)'))).toBe('Optima (2006 New Model)');
  });

  it('reads a body EPA writes in brackets as it reads a bare one', () => {
    const car = (make: string, model: string, year: number) => ({
      year,
      make,
      model,
      trim: 'base',
      engine: { fuelType: 'gasoline' as const },
    });
    expect(displayVehicleTitle(car('Mercedes-Benz', 'E320 (Wagon)', 2000))).toBe(
      '2000 Mercedes-Benz E320 Wagon',
    );
    expect(displayVehicleTitle(car('Mercedes-Benz', 'EQS 450 4matic (SUV)', 2024))).toBe(
      '2024 Mercedes-Benz EQS 450 4matic SUV',
    );
    expect(displayVehicleTitle(car('Mercedes-Benz', 'Metris (Cargo Van, LWB)', 2018))).toBe(
      '2018 Mercedes-Benz Metris Cargo Van LWB',
    );
    expect(displayVehicleTitle(car('Mercedes-Benz', 'AMG E63 S 4matic Plus (SW)', 2021))).toBe(
      '2021 Mercedes-Benz AMG E63 S 4matic Plus Wagon',
    );
    // A door count goes under the name, as a bare one does.
    const mini = { ...car('MINI', 'Cooper (3-doors)', 2015), bodyStyle: 'hatchback' as const };
    expect(displayVehicleTitle(mini)).toBe('2015 MINI Cooper');
    expect(displayNameTrim(mini)).toBe('3-door');
    // EPA left out the space before the bracket, and the drive stayed in the title.
    expect(displayVehicleTitle(car('Mitsubishi', 'Nativa 2WD(Puerto Rico Only)', 2003))).toBe(
      '2003 Mitsubishi Nativa',
    );
  });

  it('tells a Golf TDI and a 2.5 Golf from a GTI, which EPA files alike', () => {
    const vw = (model: string, fuelType: 'diesel' | 'gasoline', displacement: number) => ({
      year: 2013,
      make: 'Volkswagen',
      model,
      trim: 'golf-gti-automatic-s6',
      engine: { fuelType, displacement },
    });
    expect(displayVehicleTitle(vw('Golf', 'diesel', 2))).toBe('2013 Volkswagen Golf TDI');
    expect(displayVehicleTitle(vw('Golf', 'gasoline', 2.5))).toBe('2013 Volkswagen Golf');
    expect(displayVehicleTitle(vw('Golf GTI', 'gasoline', 2))).toBe('2013 Volkswagen Golf GTI');
    // The raised wagon read as a plain Golf on every card.
    expect(displayVehicleTitle(vw('Golf Alltrack', 'gasoline', 1.8))).toBe(
      '2013 Volkswagen Golf Alltrack',
    );
  });

  it('names the F-150 as its badge does, its test set-ups under the name', () => {
    const car = (model: string) => ({
      ...mazda3,
      make: 'Toyota',
      model,
    });
    const ford = (model: string) => ({ ...car(model), make: 'Ford', year: 2018 });
    expect(displayVehicleTitle(ford('F150 Pickup 2WD'))).toBe('2018 Ford F-150');
    expect(displayModelLabel(ford('F150 RAPTOR 4WD'))).toBe('F-150 Raptor');
    const chevrolet = (model: string) => ({ ...car(model), make: 'Chevrolet', year: 2027 });
    expect(displayVehicleTitle(chevrolet('BOLT'))).toBe('2027 Chevrolet Bolt');
    expect(displayVehicleTitle(chevrolet('Bolt EUV'))).toBe('2027 Chevrolet Bolt EUV');
    const setup = ford('F150 2WD FFV BASE PAYLOAD LT');
    expect(displayModelLabel(setup)).toBe('F-150');
    expect(displayConfigNotes(setup)).toEqual(['LT tires', 'Flex fuel (E85)']);
    const heavy = ford('F150 5.0L 2WD FFV GVWR>7599 LBS PAYLOAD PACKAGE');
    expect(displayVehicleTitle(heavy)).toBe('2018 Ford F-150');
    expect(displayConfigNotes(heavy)).toEqual([
      'GVWR over 7,599 lb',
      'Payload package',
      'Flex fuel (E85)',
    ]);
    // EPA's other test notes: stop-start, test modes, a charger's rating.
    expect(displayModelLabel(car('Elantra non-ISG'))).toBe('Elantra');
    expect(displayModelLabel(car('Corolla (1-mode TM)'))).toBe('Corolla');
    expect(displayModelLabel(car('Corolla (1-mode transmission)'))).toBe('Corolla');
    expect(displayModelLabel(car('TZ 450e 11kW  (20 inch Wheels)'))).toBe('TZ 450e');
    expect(displayConfigNotes(car('TZ 450e 11kW  (20 inch Wheels)'))).toContain(
      '11 kW onboard charger',
    );
    // A battery's kWh stays: it is the version.
    expect(displayModelLabel(car('ID.4 Pro 82kWh'))).toBe('ID.4 Pro 82kWh');
    // "LT" alone is a Chevrolet trim, not tires.
    expect(displayModelLabel(car('Silverado LT 4WD'))).toBe('Silverado LT');
  });

  it('labels EPA AV-S gearboxes as CVTs', () => {
    expect(formatTransmissionLabel({ type: 'automatic', description: 'Automatic (AV-S7)' })).toBe(
      'CVT',
    );
    expect(formatTransmissionLabel({ type: 'automatic', description: 'Automatic (S8)' })).toBe(
      '8-Speed Automatic',
    );
    // EPA's AM codes: a PDK, a DSG, a Hyundai DCT.
    expect(formatTransmissionLabel({ type: 'automatic', description: 'Automatic (AM-S7)' })).toBe(
      '7-Speed Automated Manual',
    );
    expect(formatTransmissionLabel({ type: 'automatic', description: 'Automatic (AM8)' })).toBe(
      '8-Speed Automated Manual',
    );
  });

  it('keeps multi-word families like Model 3', () => {
    const tesla = { ...mazda3, make: 'Tesla', model: 'Model 3' };
    expect(displayModelFamilyLabel(tesla)).toBe('Model 3');
    expect(displayVehicleTitle(tesla)).toBe('2026 Tesla Model 3');
  });

  it('keeps a slash in its word, and stops at a trim inside one', () => {
    const car = (year: number, make: string, model: string) => ({ ...mazda3, year, make, model });
    expect(displayVehicleTitle(car(2025, 'Dodge', 'Charger Daytona R/T AWD 255/45R20'))).toBe(
      '2025 Dodge Charger Daytona R/T',
    );
    const daytona = car(2024, 'Dodge', 'Charger 2-Dr Daytona R/T AWD 20in Goodyear');
    expect(displayVehicleTitle(daytona)).toBe('2024 Dodge Charger Daytona R/T');
    expect(displayConfigNotes(daytona)).toEqual(['20-inch wheels, Goodyear tires']);
    // EPA's names for one car, as EPA gives them.
    expect(displayVehicleTitle(car(1999, 'Dodge', 'Caravan/Grand Caravan 2WD'))).toBe(
      '1999 Dodge Caravan/Grand Caravan',
    );
    expect(
      displayVehicleTitle(car(2003, 'Chrysler', 'Town and Country/Voyager/Grand Voy. 2WD')),
    ).toBe('2003 Chrysler Town and Country/Voyager/Grand Voyager');
    const altima = car(1995, 'Nissan', 'Altima / Stanza');
    expect(displayVehicleTitle(altima)).toBe('1995 Nissan Altima / Stanza');
    expect(displayModelConfigRemainder(altima)).toBeNull();
    // A trim stops the name inside a slash as outside one.
    expect(displayVehicleTitle(car(2023, 'Toyota', 'Camry LE/SE'))).toBe('2023 Toyota Camry');
    expect(displayVehicleTitle(car(2023, 'Volkswagen', 'Jetta Sport/SE/SEL'))).toBe(
      '2023 Volkswagen Jetta Sport',
    );
    expect(displayVehicleTitle(car(1997, 'Volvo', 'S80/S80 Executive'))).toBe('1997 Volvo S80');
    // Not "Ferrari Ferrari 456 GT/GTA".
    expect(displayVehicleTitle(car(1998, 'Ferrari', 'Ferrari 456 GT/GTA'))).toBe(
      '1998 Ferrari 456 GT/GTA',
    );
    const cayenne = car(2026, 'Porsche', 'Cayenne Turbo Electric w/21in All-Season Tires');
    expect(displayVehicleTitle(cayenne)).toBe('2026 Porsche Cayenne Turbo Electric');
    expect(displayConfigNotes(cayenne)).toEqual(['21-inch wheels, all-season tires']);
  });
});

describe('displayNameTrim', () => {
  const car = (
    make: string,
    model: string,
    extra: {
      fuelType?: 'gasoline' | 'hybrid' | 'plug-in hybrid';
      bodyStyle?: 'sedan' | 'hatchback' | 'suv' | 'truck' | 'van';
    } = {},
  ) => ({
    make,
    model,
    trim: 'base',
    engine: { fuelType: extra.fuelType ?? ('gasoline' as const) },
    bodyStyle: extra.bodyStyle ?? ('suv' as const),
    transmission: { type: 'cvt' as const },
  });

  it('names the trim EPA writes into the name, which can be all that tells versions apart', () => {
    // Five 2026 RAV4 hybrids read alike: EPA names them by trim.
    const rav4 = car('Toyota', 'RAV4 AWD Limited & XSE', { fuelType: 'hybrid' });
    expect(displayNameTrim(rav4)).toBe('Limited & XSE');
    expect(displayConfigSubtitle(rav4)).toBe('Limited & XSE · CVT');
    expect(
      displayNameTrim(car('Toyota', 'RAV4 Hybrid AWD Woodland Edition', { fuelType: 'hybrid' })),
    ).toBe('Woodland Edition');
    expect(
      displayNameTrim(
        car('Toyota', 'RAV4 Plug-in Hybrid GR SPORT AWD', { fuelType: 'plug-in hybrid' }),
      ),
    ).toBe('GR SPORT');
    expect(
      displayNameTrim(car('Chevrolet', 'Silverado K10 4WD TrailBoss', { bodyStyle: 'truck' })),
    ).toBe('TrailBoss');
    expect(
      displayNameTrim(car('Toyota', 'Camry Hybrid LE', { fuelType: 'hybrid', bodyStyle: 'sedan' })),
    ).toBe('LE');
    // A van's kind, in EPA's lower case or not.
    expect(
      displayNameTrim(car('Chevrolet', 'Express 1500 2WD Passenger', { bodyStyle: 'van' })),
    ).toBe('Passenger');
    expect(displayNameTrim(car('Chevrolet', 'Astro AWD (cargo)', { bodyStyle: 'van' }))).toBe(
      'Cargo',
    );
  });

  it('leaves out what the rest of the card says', () => {
    // The drive, the fuel, a body the label names, the gearbox, the engine size.
    expect(
      displayNameTrim(car('Honda', 'Civic Hybrid', { fuelType: 'hybrid', bodyStyle: 'sedan' })),
    ).toBeNull();
    expect(displayNameTrim(car('Ford', 'S10 Pickup 2WD', { bodyStyle: 'truck' }))).toBeNull();
    expect(displayNameTrim(car('Toyota', 'Tacoma 4WD MT', { bodyStyle: 'truck' }))).toBeNull();
    expect(displayNameTrim(car('Toyota', 'RAV4 Limited AWD/SE AWD'))).toBe('SE');
    // A sedan's doors go without saying; a Wrangler's do not.
    expect(displayNameTrim(car('Mazda', '3 4-Door', { bodyStyle: 'sedan' }))).toBeNull();
    // A hatchback comes with either count, which can be all that tells two apart.
    expect(displayNameTrim(car('Saturn', 'Astra 2DR Hatchback', { bodyStyle: 'hatchback' }))).toBe(
      '2-door',
    );
    expect(displayNameTrim(car('Jeep', 'Wrangler 2dr 4WD'))).toBe('2-door');
    // A mild hybrid is filed as gasoline.
    expect(displayNameTrim(car('Land Rover', 'Evoque MHEV'))).toBe('Mild hybrid');
    // The title says the Si.
    expect(
      displayNameTrim({ ...car('Honda', 'Civic Si', { bodyStyle: 'sedan' }), variant: 'Si' }),
    ).toBeNull();
  });
});

describe('displayTrimLabel', () => {
  it('drops EPA transmission mode and lock-up codes', () => {
    expect(label('NSX', 'nsx-2mode-clkup-automatic-4-spd')).toBeNull();
    expect(label('Camry', 'camry-2mode-2lkup-automatic-4-spd')).toBeNull();
    expect(label('Diamante', 'diamante-ems-cmode-clkup-automatic-4-spd')).toBeNull();
    expect(label('Stratus', 'stratus-vmode-clkup-automatic-4-spd')).toBeNull();
    expect(label('Civic Hybrid', 'civic-vlkup-automatic-variable-gear-ratios')).toBeNull();
  });

  it('drops EPA automated-manual gear codes', () => {
    expect(label('California', 'california-automatic-am7')).toBeNull();
    expect(label('Murcielago', 'murcielago-automatic-am7')).toBeNull();
    expect(label('CLA Class', 'cla-class-automatic-am-s7')).toBeNull();
  });

  it('drops "variable gear ratios" descriptions', () => {
    expect(label('Civic', 'civic-automatic-variable-gear-ratios')).toBeNull();
  });

  it('drops model-family and body words that repeat the model', () => {
    expect(label('318i Convertible', '3-series-automatic-4-spd')).toBeNull();
    expect(label('SL320', 'sl-class-automatic-5-spd')).toBeNull();
    expect(label('M3', 'm-automatic-5-spd')).toBeNull();
    expect(label('GTI VR6', 'golf-gti-manual-5-spd')).toBeNull();
    expect(label('C1500 Pickup 2WD', 'c1500-pickup-creeper-manual-5-spd')).toBeNull();
  });

  // EPA's base model names the line, or a sibling: every 2010 Golf read
  // "GTI", every 1995 Impreza "Outback Sport", a Firebird Formula "Trans Am".
  it('leaves out the base model EPA files a car under', () => {
    expect(label('Golf', 'golf-gti-manual-6-spd')).toBeNull();
    expect(label('Impreza', 'impreza-outback-sport-manual-5-spd')).toBeNull();
    expect(label('Legacy', 'legacy-outback-clkup-automatic-4-spd')).toBeNull();
    expect(label('Firebird/Formula', 'firebird-trans-am-formula-manual-6-spd')).toBeNull();
    expect(label('GLE350 4matic', 'gle-class-automatic-7-spd')).toBeNull();
    expect(label('JCW Countryman All4', 'john-cooper-works-manual-6-spd')).toBeNull();
    expect(label('RAV4 EV', 'rav4')).toBeNull();
  });

  it('says a van is the passenger van where its name does not', () => {
    expect(label('Express 1500/2500 2WD', 'express-passenger-clkup-automatic-4-spd')).toBe(
      'Passenger',
    );
    expect(label('Express 1500 2WD Passenger', 'express-passenger-automatic-4-spd')).toBeNull();
  });

  it('shows a maker’s trim name as it is', () => {
    expect(label('Civic', 'Touring')).toBe('Touring');
  });

  it('says in French what is a word, and leaves a maker’s name be', () => {
    applyLocale('fr', fr);
    try {
      expect(label('Civic', 'Touring')).toBe('Touring');
      expect(label('Express 1500/2500 2WD', 'express-passenger-clkup-automatic-4-spd')).toBe(
        'Passagers',
      );
      const named = (model: string, bodyStyle: 'van' | 'hatchback' | 'suv') =>
        displayNameTrim({
          make: 'Make',
          model,
          trim: 'base',
          engine: { fuelType: 'gasoline' },
          bodyStyle,
        });
      expect(named('Astro AWD (cargo)', 'van')).toBe('Marchandises');
      expect(named('Astra 2DR Hatchback', 'hatchback')).toBe('2 portes');
      expect(named('RAV4 AWD Limited & XSE', 'suv')).toBe('Limited & XSE');
    } finally {
      applyLocale('en');
    }
  });

  it('returns null rather than an empty label', () => {
    expect(label('Camry', 'camry-manual-5-spd')).toBeNull();
    expect(label('Camry', 'base')).toBeNull();
  });
});
