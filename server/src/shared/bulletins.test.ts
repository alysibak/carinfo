import { describe, expect, it } from 'vitest';
import {
  bulletinClean,
  bulletinKind,
  bulletinPartFamily,
  bulletinPartsNamed,
  bulletinSaysSomething,
  bulletinSplit,
  bulletinSystem,
  bulletinText,
  programSplit,
} from './bulletins';

describe('bulletinText', () => {
  it('puts NHTSA’s capitals in sentence case, keeping the shop’s abbreviations', () => {
    expect(bulletinText('SOME VEHICLES MAY HAVE A CVT JUDDER. REPROGRAM THE PCM.')).toBe(
      'Some vehicles may have a CVT judder. Reprogram the PCM.',
    );
    expect(bulletinText('A/C BLOWS WARM AIR AT IDLE; REPLACE THE HVAC CONTROL MODULE.')).toBe(
      'A/C blows warm air at idle; replace the HVAC control module.',
    );
  });

  it('keeps codes, numbers and the car’s own names as written', () => {
    expect(
      bulletinText('2016-2018 CIVIC 2.0L: MIL ON WITH DTC P0420. SEE BULLETIN 19-001.', [
        'Honda',
        'Civic',
      ]),
    ).toBe('2016-2018 Civic 2.0L: MIL on with DTC P0420. See bulletin 19-001.');
  });

  it('keeps abbreviations joined by a slash', () => {
    expect(bulletinText('CVT/TCM CALIBRATION DATA WRITE PROCEDURE')).toBe(
      'CVT/TCM calibration data write procedure',
    );
  });

  it('leaves text that already has lowercase alone', () => {
    expect(bulletinText('  Rattle from the  dash at 40 km/h ')).toBe(
      'Rattle from the dash at 40 km/h',
    );
  });

  it('reads plain words that look like abbreviations in lowercase', () => {
    expect(bulletinText('THE CAMERA CAN SHOW A BLANK MAP SCREEN.')).toBe(
      'The camera can show a blank map screen.',
    );
  });
});

describe('bulletinKind', () => {
  it('finds a warranty extension in the makers’ words', () => {
    expect(bulletinKind('WARRANTY EXTENSION: AIR CONDITIONING CONDENSER')).toBe('warranty');
    expect(bulletinKind('SPECIAL COVERAGE ADJUSTMENT - FUEL PUMP')).toBe('warranty');
    expect(bulletinKind('HONDA IS EXTENDING... EXTENDED WARRANTY ON THE CVT TO 7 YEARS')).toBe(
      'warranty',
    );
    expect(bulletinKind('THIS NOTICE EXTENDS THE POWERTRAIN WARRANTY')).toBe('warranty');
  });

  it('finds a free repair program', () => {
    expect(bulletinKind('CUSTOMER SATISFACTION PROGRAM 19N02 - REAR SEAT LATCH')).toBe('program');
    expect(bulletinKind('LIMITED SERVICE CAMPAIGN: ENGINE MOUNT')).toBe('program');
  });

  it('is not fooled by a bulletin that says it is neither', () => {
    expect(bulletinKind('THIS IS NOT A WARRANTY EXTENSION. REPLACE THE GASKET.')).toBeUndefined();
    expect(bulletinKind('IF THE VEHICLE IS OUT OF WARRANTY, CUSTOMER PAYS')).toBeUndefined();
    expect(bulletinKind('ROUGH IDLE AFTER COLD START: REPROGRAM THE ECM')).toBeUndefined();
  });
});

describe('bulletinSystem', () => {
  it('takes the system from NHTSA’s component path', () => {
    expect(bulletinSystem('POWER TRAIN:AUTOMATIC TRANSMISSION')).toBe('POWER TRAIN');
    expect(bulletinSystem('ELECTRICAL SYSTEM')).toBe('ELECTRICAL SYSTEM');
    expect(bulletinSystem('')).toBe('UNKNOWN OR OTHER');
  });
});

describe('reading NHTSA’s manufacturer-communication summaries', () => {
  it('cleans the typists’ marks, the maker’s name, buttons and broken dashes', () => {
    expect(
      bulletinClean(
        'TOYOTA:   SEE DOCUMENT SEARCH BUTTON FOR OWNER LETTER.  DUE TO SIGNIFICANT RUST PERFORATION, A LIMITED SERVICE CAMPAIGN HAS BEEN ISSUED.       *PE',
      ),
    ).toBe('DUE TO SIGNIFICANT RUST PERFORATION, A LIMITED SERVICE CAMPAIGN HAS BEEN ISSUED.');
    expect(bulletinClean('Some 2018 ? 2020 model year Toyota vehicles')).toBe(
      'Some 2018–2020 model year Toyota vehicles',
    );
    expect(bulletinClean('TT: NOTE: This document only applies to certain audio packages.')).toBe(
      'NOTE: This document only applies to certain audio packages.',
    );
    // A heading that says what the document is stays; a model named TT stays.
    expect(bulletinClean('GMC/BUICK/CHEVROLET SPECIAL COVERAGE:  FUEL PUMP.')).toBe(
      'GMC/BUICK/CHEVROLET SPECIAL COVERAGE: FUEL PUMP.',
    );
    expect(bulletinClean('TT RS engine noise at idle.')).toBe('TT RS engine noise at idle.');
  });

  it('puts back the apostrophes, dashes and signs NHTSA’s export lost', () => {
    expect(
      bulletinClean('The engine cranks, but it won?t start. The driver?s door won?t lock.'),
    ).toBe("The engine cranks, but it won't start. The driver's door won't lock.");
    expect(bulletinClean('Warranty Extension: 2007?13 MDX and 2010?12 ZDX')).toBe(
      'Warranty Extension: 2007–13 MDX and 2010–12 ZDX',
    );
    expect(bulletinClean('Charge between -10?C (14?F) and 50?C at 1,100?1,500 rpm')).toBe(
      'Charge between -10°C (14°F) and 50°C at 1,100–1,500 rpm',
    );
    expect(
      bulletinClean('CLUSTER MESSAGE &#39;REFILL COOLANT&#39;&#13; THE &ldquo;ICCU&rdquo; UNIT'),
    ).toBe('CLUSTER MESSAGE \'REFILL COOLANT\' THE "ICCU" UNIT');
    expect(bulletinClean('2011?2019 LEAF Lithium?ion Battery Bonding Plate')).toBe(
      '2011–2019 LEAF Lithium-ion Battery Bonding Plate',
    );
    // A question stays one, and a name's own "&" stays.
    expect(bulletinClean('Is the lamp on? See the R&R steps at youtube.com/watch?v=znqYo86')).toBe(
      'Is the lamp on? See the R&R steps at youtube.com/watch?v=znqYo86',
    );
  });

  it('takes the title where the summary gives one, else the first sentence', () => {
    expect(
      bulletinSplit(
        'Front Lower Ball Joint Inspection    Some customers may comment on a ticking noise.',
      ).headline,
    ).toBe('Front Lower Ball Joint Inspection');
    expect(
      bulletinSplit('SERVICE ACTION: INHIBITOR SWITCH (SA317A) - This bulletin has been revised.')
        .headline,
    ).toBe('SERVICE ACTION: INHIBITOR SWITCH (SA317A)');
    expect(
      bulletinSplit(
        'Rear Brake Squeak Type Noise Condition Some customers may comment on a squeak.',
      ).headline,
    ).toBe('Rear Brake Squeak Type Noise');
    // A title in capitals, then the text: Nissan's; Chrysler's before "The customer may".
    expect(
      bulletinSplit(
        'REMOTE ENGINE START NOT WORKING Because of a software issue, it may not start.',
      ),
    ).toEqual({
      headline: 'REMOTE ENGINE START NOT WORKING',
      rest: 'Because of a software issue, it may not start.',
    });
    expect(
      bulletinSplit(
        '2.4L Excessive Oil Consumption XB1 Warranty Extension The customer may describe a lamp.',
      ).headline,
    ).toBe('2.4L Excessive Oil Consumption XB1 Warranty Extension');
    expect(bulletinSplit('CVT Warranty Extension').headline).toBe('CVT Warranty Extension');
    // "Co." and "Inc." end no sentence.
    expect(
      bulletinSplit(
        'American Honda Motor Co., Inc. is investigating an oil leak. Replace the cover.',
      ),
    ).toEqual({
      headline: 'American Honda Motor Co., Inc. is investigating an oil leak.',
      rest: 'Replace the cover.',
    });
  });

  it('leaves out what says nothing: a bare label, paperwork, recalls, obsolete notices', () => {
    expect(bulletinSaysSomething('Service Bulletin')).toBe(false);
    expect(bulletinSaysSomething('"ServiceNews Article')).toBe(false);
    expect(
      bulletinSaysSomething('OBSOLETE NOTICE  July 09, 2021: This bulletin is now obsolete.'),
    ).toBe(false);
    expect(
      bulletinSaysSomething('DL: The subject vehicles are equipped with a low-pressure fuel pump.'),
    ).toBe(false);
    expect(
      bulletinSaysSomething(
        'PRODUCT IMPROVEMENT CAMPAIGN: OWNER RENOTIFICATION (PI2106) - This document is the owner letter.',
      ),
    ).toBe(false);
    expect(
      bulletinSaysSomething(
        'On Friday, January 29, 2016, American Honda Motor Co., Inc. notified NHTSA of a stop sale and safety recall.',
      ),
    ).toBe(false);
    expect(
      bulletinSaysSomething(
        'Some 2018 F-150 vehicles equipped with a 5.0L engine may exhibit excessive oil consumption.',
      ),
    ).toBe(true);
  });

  it('names the parts a bulletin’s words are about', () => {
    expect(bulletinPartsNamed('Rear brake squeak type noise')).toEqual([
      'SERVICE BRAKES',
      'SERVICE BRAKES, HYDRAULIC',
      'SERVICE BRAKES, ELECTRIC',
    ]);
    // A brake light is lighting, not brakes.
    expect(bulletinPartsNamed('Is the high mount brake light detached?')).toEqual([
      'EXTERIOR LIGHTING',
    ]);
    expect(bulletinPartsNamed('CVT judder at low speed; reprogram the engine computer')).toEqual([
      'POWER TRAIN',
      'ENGINE',
      'ENGINE AND ENGINE COOLING',
    ]);
    expect(bulletinPartsNamed('Front license plate bracket installation')).toEqual([]);
    // A steering gearbox is steering; the A/C compressor's clutch is the A/C.
    expect(
      bulletinPartsNamed(
        'Certain service part electric power steering (EPS) gearbox assemblies were not made to specification.',
      ),
    ).toEqual(['STEERING']);
    expect(bulletinPartsNamed('Steering gearbox noise when turning')).toEqual(['STEERING']);
    expect(bulletinPartsNamed('A/C compressor clutch does not engage')).toEqual([
      'HEATER, AIR CONDITIONER, ANTIFREEZE',
    ]);
    expect(bulletinPartsNamed('Clutch pedal sticks; gearbox whine in 3rd')).toEqual([
      'POWER TRAIN',
    ]);
    // Backing up: the camera, park assist and the rear sensors.
    expect(
      bulletinPartsNamed(
        'While conducting a hands free call the rear park assist chime may not work.',
      ),
    ).toEqual(['BACK OVER PREVENTION']);
    expect(
      bulletinPartsNamed(
        'When reversing near a chain link fence, a back-up sensor system message may show.',
      ),
    ).toContain('BACK OVER PREVENTION');
    expect(bulletinPartsNamed('Rear oxygen sensor replacement procedure')).not.toContain(
      'BACK OVER PREVENTION',
    );
    expect(bulletinPartsNamed('Extending the warranty on the A/C condenser')[0]).toBe(
      'HEATER, AIR CONDITIONER, ANTIFREEZE',
    );
  });

  it('counts NHTSA’s old and new names for one system as one', () => {
    expect(bulletinPartFamily('ENGINE AND ENGINE COOLING')).toBe('ENGINE');
    expect(bulletinPartFamily('ENGINE')).toBe('ENGINE');
    expect(bulletinPartFamily('VISIBILITY/WIPER')).toBe('VISIBILITY');
    expect(bulletinPartFamily('SERVICE BRAKES, HYDRAULIC')).toBe('SERVICE BRAKES');
    expect(bulletinPartFamily('SEATS')).toBe('SEATS');
    expect(bulletinPartFamily('WHEEL HUB')).toBe('WHEEL HUB');
  });

  it('finds the programs the newer summaries announce', () => {
    expect(
      bulletinKind(
        'The warranty coverage for the engine long block has been extended to 10 years or 120,000 miles.',
      ),
    ).toBe('warranty');
    expect(
      bulletinKind('SERVICE ACTION: INHIBITOR SWITCH - REPLACEMENT (SA317A) - This bulletin…'),
    ).toBe('program');
    expect(
      bulletinKind('Hyundai Motor America is conducting a Service Campaign to update the TCM.'),
    ).toBe('program');
    expect(
      bulletinKind('Check the gasket. If the service campaign was performed, replace the seal.'),
    ).toBeUndefined();
  });
});

describe('programSplit', () => {
  it('leads with the sentence that states the extension, not the reason before it', () => {
    const text = bulletinClean(
      'Service Bulletin - Due to a new North America regulation which introduces a new refrigerant and oil requirement, the compressor shaft seal may leak. American Honda is extending the warranty on the A/C compressor shaft seal from the original 3 years to 10 years from the original date of purchase, with no mileage limitation. The new refrigerant and oil may cause swelling of the compressor shaft seal.',
    );
    const { headline, rest } = programSplit(text, 'warranty');
    expect(headline).toBe(
      'American Honda is extending the warranty on the A/C compressor shaft seal from the original 3 years to 10 years from the original date of purchase, with no mileage limitation.',
    );
    expect(rest).toMatch(/^Due to a new North America regulation/);
    expect(rest).toMatch(/swelling of the compressor shaft seal\.$/);
  });

  it('takes the sentence naming the part and terms over an announcement naming neither', () => {
    const text = bulletinClean(
      'Dealer Message - Today, April 5, 2019, American Honda is announcing a warranty extension for certain 2016-18 Civic and 2017-18 CR-V vehicles due to drivability concerns. American Honda is extending the powertrain warranty on the camshafts and rocker arm assemblies from the original 5 years/60,000 miles to 6 years/unlimited miles from the original date of sale.',
    );
    const { headline, rest } = programSplit(text, 'warranty');
    expect(headline).toMatch(
      /^American Honda is extending the powertrain warranty on the camshafts/,
    );
    expect(rest).toMatch(/^Today, April 5, 2019/);
  });

  it('puts the subject before a title that is only the program’s name and number', () => {
    const { headline, rest } = programSplit(
      'SPECIAL SERVICE CAMPAIGN 20E - REAR BRAKE TUBE.',
      'program',
    );
    expect(headline).toBe('REAR BRAKE TUBE.');
    expect(rest).toBe('SPECIAL SERVICE CAMPAIGN 20E.');
    expect(
      programSplit('SERVICE CAMPAIGN - REGARDING SOFTWARE DOWNLOAD PROCEDURES.', 'program')
        .headline,
    ).toBe('SOFTWARE DOWNLOAD PROCEDURES.');
  });

  it('keeps a title that says more than the sentence announcing the program', () => {
    const text =
      'THE PITMAN ARM RETAINING NUB MAY NOT BE TIGHTENED TO SPECIFICATIONS. FORD IS PROVIDING A NO-CHARGE CUSTOMER SATISFACTION PROGRAM, #03B08, TO TIGHTEN THE PITMAN ARM NUT.';
    expect(programSplit(text, 'program')).toEqual(bulletinSplit(text));
  });

  it('never leads with a heading or a note on the program’s progress', () => {
    const text = 'SPECIAL SERVICE CAMPAIGN K0B   Frequently Asked Questions   Q: Which cars?';
    expect(programSplit(text, 'program')).toEqual(bulletinSplit(text));
    const note =
      'Customer Satisfaction Program   Phased launch complete. Dealers may now order parts.';
    expect(programSplit(note, 'program')).toEqual(bulletinSplit(note));
  });

  it('keeps a title that already names the part', () => {
    const text =
      'ENGINE SHORT BLOCK WARRANTY EXTENSION   Hyundai is extending the warranty on the engine short block to 15 years/150,000 miles.';
    expect(programSplit(text, 'warranty')).toEqual(bulletinSplit(text));
  });

  it('does not lead with a sentence saying the bulletin is no program', () => {
    const text =
      'Engine runs rough at idle. This bulletin is not a warranty extension. Reprogram the ECM.';
    expect(programSplit(text, 'warranty')).toEqual(bulletinSplit(text));
  });
});
