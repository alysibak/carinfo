import { describe, expect, it } from 'vitest';
import {
  compactKey,
  heavyDutyFamily,
  makeKey,
  modelParts,
  plainNotice,
  prettyMake,
  prettyName,
  splitTireSize,
} from './vehicle-names.js';

describe('prettyName', () => {
  it('writes words in capitals as words and keeps codes in capitals', () => {
    expect(prettyName('HARLEY-DAVIDSON')).toBe('Harley-Davidson');
    expect(prettyName('STREET GLIDE (FLHX)')).toBe('Street Glide (FLHX)');
    expect(prettyName('ELECTRA GLIDE ULTRA CLASSIC (FLHTCUI)')).toBe(
      'Electra Glide Ultra Classic (FLHTCUI)',
    );
    expect(prettyName('V-ROD (VRSCA)')).toBe('V-Rod (VRSCA)');
    expect(prettyName('GL1800')).toBe('GL1800');
    expect(prettyName('NINJA ZX-6R')).toBe('Ninja ZX-6R');
    expect(prettyName('SOFTAIL FAT BOY')).toBe('Softail Fat Boy');
    expect(prettyName('CVO ROAD GLIDE')).toBe('CVO Road Glide');
    expect(prettyName('JAY FLIGHT SLX')).toBe('Jay Flight SLX');
    expect(prettyName('MOMENTUM FIFTH WHEEL')).toBe('Momentum Fifth Wheel');
    expect(prettyName('GRAND DESIGN')).toBe('Grand Design');
  });

  it('keeps long words whole where consonants meet', () => {
    expect(prettyName('AIRSTREAM')).toBe('Airstream');
    expect(prettyName('FREIGHTLINER')).toBe('Freightliner');
    expect(prettyName('SPORTSTER NIGHTSTER')).toBe('Sportster Nightster');
    expect(prettyName('INNSBRUCK')).toBe('Innsbruck');
  });

  it('keeps small words small inside a name, and a name already in mixed case', () => {
    expect(prettyName('SPIRIT OF MOBILITY')).toBe('Spirit of Mobility');
    expect(prettyName('PhantomGoGo')).toBe('PhantomGoGo');
    expect(prettyName('SAFETY 1ST')).toBe('Safety 1st');
    expect(prettyName('MOMENTUM 385TH')).toBe('Momentum 385TH');
    expect(prettyName('HÉLIO')).toBe('Hélio');
  });
});

describe('prettyMake and makeKey', () => {
  it('drops a company’s legal form from the name', () => {
    expect(prettyMake('PRIME TIME MFG')).toBe('Prime Time');
    expect(prettyMake('TAIYANG TAIYANGFENG RUBBER CO. INC.')).toBe('Taiyang Taiyangfeng Rubber');
    expect(prettyMake('KZ RV')).toBe('KZ RV');
  });

  it('takes two spellings of a make for one', () => {
    expect(makeKey('INDIAN MOTORCYCLE')).toBe(makeKey('INDIAN'));
    expect(makeKey('E-Z GO')).toBe(makeKey('EZGO'));
    expect(makeKey('THOR MOTOR COACH')).toBe(makeKey('THOR'));
    expect(makeKey('FLEETWOOD RV')).toBe(makeKey('FLEETWOOD'));
    expect(makeKey('IC BUS')).toBe(makeKey('IC'));
    expect(makeKey('BAJA MOTORSPORTS')).toBe(makeKey('BAJA'));
    expect(makeKey('FOREST RIVER')).not.toBe(makeKey('FOREST'));
  });
});

describe('modelParts', () => {
  it('sets a maker’s code apart from the name', () => {
    expect(modelParts('STREET GLIDE (FLHX)')).toEqual({ base: 'STREET GLIDE', codes: ['FLHX'] });
    expect(modelParts('GL1800')).toEqual({ base: 'GL1800', codes: [] });
    expect(modelParts('(FLHX)')).toEqual({ base: 'FLHX', codes: ['FLHX'] });
    expect(compactKey('MX Z')).toBe(compactKey('MXZ'));
  });
});

describe('splitTireSize', () => {
  it('takes the size off the end of a tire’s name', () => {
    expect(splitTireSize('CHAMPIRO TOURING A/S 205/65R16')).toEqual({
      line: 'CHAMPIRO TOURING A/S',
      size: '205/65R16',
    });
    for (const [name, size] of [
      ['DURANGO XTR LT285/75R16', 'LT285/75R16'],
      ['FLITE-LINE A/S P205/75R14', 'P205/75R14'],
      ['MINI SPARE TIRE T125/80D16', 'T125/80D16'],
      ['M854 425/65R22.5', '425/65R22.5'],
      ['CONTIGO! 100/90-18', '100/90-18'],
      ['ASTRO 9.50R16.5', '9.50R16.5'],
      ['DR444 LRH 11R24.5', '11R24.5'],
      ['MDG TURNPIKE TRANSCON 7.50X16', '7.50X16'],
      ['NT05 295/35ZR18', '295/35ZR18'],
      ['ACCOLADE AC01 3.50-18', '3.50-18'],
      ['DUAL STEEL II GR78-15', 'GR78-15'],
      ['AGILIS CROSSCLIMATE 205/65R15C', '205/65R15C'],
      ['BTR55ST ST235/85R16', 'ST235/85R16'],
    ] as const) {
      expect(splitTireSize(name).size).toBe(size);
    }
  });

  it('leaves a name with no size whole', () => {
    expect(splitTireSize('CROSSCLIMATE')).toEqual({ line: 'CROSSCLIMATE' });
    expect(splitTireSize('SENSYS 01')).toEqual({ line: 'SENSYS 01' });
  });
});

describe('heavyDutyFamily', () => {
  it('names a pickup or van past what EPA rates for its family', () => {
    expect(heavyDutyFamily('FORD', 'F-250 SUPER DUTY')).toBe('F-250');
    expect(heavyDutyFamily('FORD', 'F-450 CHASSIS CAB')).toBe('F-450');
    expect(heavyDutyFamily('FORD', 'F SUPER DUTY')).toBe('SUPER DUTY');
    expect(heavyDutyFamily('FORD', 'E350')).toBe('E-350');
    expect(heavyDutyFamily('RAM', '3500')).toBe('3500');
    expect(heavyDutyFamily('DODGE', 'RAM 2500 PICKUP')).toBe('RAM 2500');
    expect(heavyDutyFamily('CHEVROLET', 'SILVERADO 2500HD')).toBe('SILVERADO HD');
    expect(heavyDutyFamily('GMC', 'SIERRA HD')).toBe('SIERRA HD');
    expect(heavyDutyFamily('MERCEDES-BENZ', 'SPRINTER 3500')).toBe('SPRINTER');
    expect(heavyDutyFamily('NISSAN', 'NV2500')).toBe('NV');
  });

  it('leaves the pickups and vans the car pages have', () => {
    expect(heavyDutyFamily('FORD', 'F-150')).toBeNull();
    expect(heavyDutyFamily('RAM', '1500')).toBeNull();
    expect(heavyDutyFamily('FORD', 'TRANSIT CONNECT')).toBeNull();
    expect(heavyDutyFamily('RAM', 'PROMASTER CITY')).toBeNull();
    expect(heavyDutyFamily('NISSAN', 'NV200')).toBeNull();
    expect(heavyDutyFamily('HONDA', 'RIDGELINE')).toBeNull();
  });
});

describe('plainNotice', () => {
  it('gives a link’s address and drops the markup', () => {
    expect(
      plainNotice(
        'Owners may call Britax. <a href="https://www.tc.gc.ca/eng/recall.html">Click here for more information</a>',
      ),
    ).toBe('Owners may call Britax. https://www.tc.gc.ca/eng/recall.html');
    expect(plainNotice('Visit <a href="https://kidde.com">Kidde’s site</a> &amp; read on.')).toBe(
      'Visit Kidde’s site (https://kidde.com) & read on.',
    );
    expect(plainNotice('Issue:\r\nA bolt may break.<br>\n\n\n\nSafety Risk: A crash.')).toBe(
      'Issue:\nA bolt may break.\n\nSafety Risk: A crash.',
    );
  });

  it('keeps the address of a link however it is quoted, and says it once', () => {
    expect(
      plainNotice('<a href=https://www.r0183info.ca/>Click here for more information. </a>'),
    ).toBe('https://www.r0183info.ca/');
    expect(
      plainNotice(
        'Visit <a href= https://www.bmw.ca/en/recall.html> https://www.bmw.ca/en/recall.html</a>.',
      ),
    ).toBe('Visit https://www.bmw.ca/en/recall.html.');
    expect(
      plainNotice('<a href="http://www.hyundaiengineinfo.ca">www.hyundaiengineinfo.ca</a>'),
    ).toBe('http://www.hyundaiengineinfo.ca');
    expect(plainNotice('<a href=""mailto:service@gracobaby.ca"">service@gracobaby.ca</a>')).toBe(
      'service@gracobaby.ca',
    );
  });

  it('reads the notices in French alike', () => {
    expect(
      plainNotice(
        '<a href=https://www.r0183info.ca/fr/>Cliquer ici pour plus de renseignements. </a>',
      ),
    ).toBe('https://www.r0183info.ca/fr/');
    expect(plainNotice('Le message <<Trailer brake module fault >> pourrait s’afficher.')).toBe(
      'Le message « Trailer brake module fault » pourrait s’afficher.',
    );
  });
});
