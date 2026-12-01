import { describe, expect, it } from 'vitest';
import { infoboxes } from './wiki-photos.js';
import {
  VEHICLE_INFOBOXES,
  articleTitles,
  factText,
  infoboxFacts,
  namesModel,
  readableTemplates,
} from './vehicle-wiki.js';

const GOLD_WING = `{{Short description|Touring motorcycle}}
{{Infobox motorcycle
| name             = Honda Gold Wing
| image            = 2018 Honda Gold Wing Tour.jpg
| manufacturer     = [[Honda]]
| production       = 1974–present
| assembly         = [[Marysville, Ohio]] (1980–2010)<br />[[Kumamoto]], Japan (2011–present)
| class            = [[Touring motorcycle|Touring]]
| engine           = {{convert|1833|cc|cuin|abbr=on}} [[flat-six engine|flat-six]]<ref>Honda specs</ref>
| power            = {{convert|125|hp|kW|abbr=on}} @ 5,500 rpm
| torque           = {{convert|170|Nm|lbft|abbr=on}}
| transmission     = 6-speed manual or 7-speed [[dual-clutch transmission|DCT]]
| wet_weight       = {{convert|379|kg|lb|abbr=on}}
| seat_height      = {{convert|745|mm|in|abbr=on}}
| fuel_capacity    = {{convert|21.1|L|impgal USgal|abbr=on}}
| related          = [[Honda Valkyrie]]
}}
The '''Honda Gold Wing''' is a series of touring motorcycles.`;

describe('reading a vehicle article’s infobox', () => {
  it('finds a motorcycle’s infobox as well as a car’s', () => {
    expect(infoboxes(GOLD_WING)).toEqual([]);
    expect(infoboxes(GOLD_WING, VEHICLE_INFOBOXES)).toHaveLength(1);
  });

  it('gives its facts in plain words, with their units', () => {
    const [params] = infoboxes(GOLD_WING, VEHICLE_INFOBOXES);
    expect(infoboxFacts(params)).toEqual([
      ['Class', 'Touring'],
      ['Production', '1974–present'],
      ['Built in', 'Marysville, Ohio (1980–2010) Kumamoto, Japan (2011–present)'],
      ['Engine', '1833 cc flat-six'],
      ['Power', '125 hp @ 5,500 rpm'],
      ['Torque', '170 N·m'],
      ['Transmission', '6-speed manual or 7-speed DCT'],
      ['Fuel capacity', '21.1 L'],
      ['Weight', '379 kg'],
      ['Seat height', '745 mm'],
    ]);
  });

  it('says a weight is dry, and skips what says nothing', () => {
    expect(infoboxFacts({ dry_weight: '{{convert|218|kg|lb}}', power: 'N/A' })).toEqual([
      ['Dry weight', '218 kg'],
    ]);
  });

  it('reads ranges, lists and long values', () => {
    expect(readableTemplates('{{cvt|90|to|100|hp}}')).toBe('90–100 hp');
    expect(factText('{{ubl|Manual|Automatic}}')).toBe('Manual, Automatic');
    expect(factText('{{plainlist|\n* 5-speed\n* 6-speed}}')).toBe('5-speed, 6-speed');
    expect(factText('x '.repeat(100), 20)!.length).toBeLessThanOrEqual(21);
  });
});

describe('finding a model’s article', () => {
  it('tries the make and model, its codes, and the name without its kind', () => {
    expect(articleTitles('Honda', 'GL1800')).toEqual(['Honda GL1800']);
    expect(articleTitles('Harley-Davidson', 'Street Glide (FLHX)', ['FLHX'])).toEqual([
      'Harley-Davidson Street Glide',
      'Harley-Davidson FLHX',
    ]);
    expect(articleTitles('Blue Bird', 'Vision School Bus')).toEqual([
      'Blue Bird Vision School Bus',
      'Blue Bird Vision',
    ]);
    expect(articleTitles('Indian Motorcycle', 'Scout Bobber')).toEqual(['Indian Scout Bobber']);
  });

  it('takes a search result only when its title names the model', () => {
    expect(namesModel('Honda CBR600RR', 'CBR600RA')).toBe(true);
    expect(namesModel('Harley-Davidson Touring', 'Street Glide')).toBe(false);
    expect(namesModel('Polaris RZR', 'RZR XP 1000')).toBe(true);
    expect(namesModel('Honda Gold Wing', 'GL1800')).toBe(false);
  });
});
