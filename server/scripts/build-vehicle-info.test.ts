import { describe, expect, it } from 'vitest';
import type { VehiclesFile } from '../src/types/vehicle.types.js';
import type { ApiGet, WikiResponse } from './lib/wiki-photos.js';
import { matchTireGrades, wikipedia } from './build-vehicle-info.js';

const model = (name: string, slug: string, aka?: string[]) => ({
  name,
  slug,
  ...(aka ? { aka } : {}),
  recalls: [{ number: '2018001', years: [2018] }],
});

const file: VehiclesFile = {
  source: '',
  complaintsSource: '',
  builtAt: '2026-12-01',
  recalls: {},
  kinds: {
    'heavy-duty': [
      {
        name: 'Ford',
        slug: 'ford',
        models: [model('F-250', 'f-250'), model('(model not named)', 'ford')],
      },
      {
        name: 'Mercedes-Benz',
        slug: 'mercedes-benz',
        models: [model('Sprinter 3500', 'sprinter-3500')],
      },
    ],
    tires: [
      {
        name: 'Cooper',
        slug: 'cooper',
        models: [
          model('Discoverer AT3 4S', 'discoverer-at3-4s'),
          model('Weathermaster', 'weathermaster'),
        ],
      },
    ],
  },
};

const SUPER_DUTY = `{{Infobox automobile
| name = Ford Super Duty
| image = 2017 Ford F-250 Super Duty.jpg
| manufacturer = [[Ford Motor Company|Ford]]
| production = 1998–present
| engine = 6.7 L ''Power Stroke'' [[V8 engine|V8]]
| weight = {{convert|3175|kg|lb|abbr=on}}
}}`;
const SPRINTER = `{{Infobox automobile
| name = Mercedes-Benz Sprinter
| manufacturer = [[Mercedes-Benz]]
| class = [[Van|Light commercial vehicle]]
| transmission = 7-speed automatic
}}`;

/** A Wikipedia that knows two articles: one reached by a redirect, one by a search. */
const fakeWikipedia: ApiGet = async (params) => {
  const titles = (params.titles ?? '').split('|').filter(Boolean);
  if (params.list === 'search') {
    return {
      query: {
        search: params.srsearch?.startsWith('Mercedes-Benz Sprinter')
          ? [{ title: 'Mercedes-Benz Sprinter' }]
          : [],
      },
    };
  }
  if (params.prop === 'revisions') {
    const text: Record<string, string> = {
      'Ford Super Duty': SUPER_DUTY,
      'Mercedes-Benz Sprinter': SPRINTER,
    };
    return {
      query: {
        pages: titles.map((title) => ({
          title,
          revisions: [{ slots: { main: { content: text[title] } } }],
        })),
      },
    };
  }
  if (params.prop === 'imageinfo') {
    return {
      query: {
        pages: titles.map((title) => ({
          title,
          imagerepository: 'shared',
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/x/Super_Duty_2017.jpg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Super_Duty_2017.jpg',
              mime: 'image/jpeg',
              extmetadata: {
                Artist: { value: 'A. Driver' },
                LicenseShortName: { value: 'CC BY-SA 4.0' },
              },
            },
          ],
        })),
      },
    } as WikiResponse;
  }
  if (params.prop === 'extracts') {
    return {
      query: {
        pages: titles.map((title) => ({
          title,
          extract: `The ${title} is a heavy-duty truck. It is sold in Canada.`,
        })),
      },
    } as WikiResponse;
  }
  // Resolving titles: "Ford F-250" redirects to the Super Duty; nothing else is an article.
  return {
    query: {
      redirects: titles.includes('Ford F-250')
        ? [{ from: 'Ford F-250', to: 'Ford Super Duty' }]
        : [],
      pages: titles.map((title) =>
        title === 'Ford F-250' ? { title: 'Ford Super Duty' } : { title, missing: true },
      ),
    },
  };
};

describe('collecting what each vehicle is', () => {
  it('reads the article a model’s name redirects to, or a search finds that names it', async () => {
    const models = await wikipedia(file, fakeWikipedia);
    expect(Object.keys(models).sort()).toEqual([
      '/heavy-duty/ford/f-250',
      '/heavy-duty/mercedes-benz/sprinter-3500',
    ]);
    expect(models['/heavy-duty/ford/f-250']).toEqual({
      title: 'Ford Super Duty',
      url: 'https://en.wikipedia.org/wiki/Ford_Super_Duty',
      extract: 'The Ford Super Duty is a heavy-duty truck. It is sold in Canada.',
      facts: [
        ['Production', '1998–present'],
        ['Engine', '6.7 L Power Stroke V8'],
        ['Weight', '3175 kg'],
      ],
      photo: {
        src: 'https://upload.wikimedia.org/x/Super_Duty_2017.jpg',
        page: 'https://commons.wikimedia.org/wiki/File:Super_Duty_2017.jpg',
        artist: 'A. Driver',
        license: 'CC BY-SA 4.0',
      },
    });
    expect(models['/heavy-duty/mercedes-benz/sprinter-3500'].facts).toEqual([
      ['Class', 'Light commercial vehicle'],
      ['Transmission', '7-speed automatic'],
    ]);
  });

  it('gives each tire line NHTSA’s grades across its sizes', () => {
    const rows = [
      {
        'Brand Name': 'COOPER',
        'Tire Line': 'DISCOVERER AT3 4S',
        'UTQG Treadwear': '600',
        'UTQG Traction': 'A',
        'UTQG Temperature': 'B',
      },
      {
        'Brand Name': 'COOPER',
        'Tire Line': 'DISCOVERER AT3 4S',
        'UTQG Treadwear': '500',
        'UTQG Traction': 'A',
        'UTQG Temperature': 'A',
      },
      {
        'Brand Name': 'COOPER',
        'Tire Line': 'CS5 ULTRA TOURING',
        'UTQG Treadwear': '780',
        'UTQG Traction': 'A',
        'UTQG Temperature': 'A',
      },
    ];
    expect(matchTireGrades(rows, file)).toEqual({
      '/tires/cooper/discoverer-at3-4s': {
        line: 'COOPER DISCOVERER AT3 4S',
        treadwear: [500, 600],
        traction: ['A'],
        temperature: ['A', 'B'],
        sizes: 2,
      },
    });
  });

  it('says plainly when NHTSA’s file lacks the columns it needs', () => {
    expect(() => matchTireGrades([{ Name: 'x' }], file)).toThrow(/no brand, line or treadwear/);
  });
});
