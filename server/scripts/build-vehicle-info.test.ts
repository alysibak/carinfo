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
    motorcycles: [
      {
        name: 'Honda',
        slug: 'honda',
        models: [model('GL1800', 'gl1800'), model('CBR600RA', 'cbr600ra')],
      },
      {
        name: 'Harley-Davidson',
        slug: 'harley-davidson',
        models: [
          model('Street Glide (FLHX)', 'street-glide'),
          model('(model not named)', 'harley-davidson'),
        ],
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

const GOLD_WING = `{{Infobox motorcycle
| name = Honda Gold Wing
| image = Gold Wing 2018.jpg
| manufacturer = [[Honda]]
| production = 1974–present
| engine = {{convert|1833|cc|cuin|abbr=on}} flat-six
| wet_weight = {{convert|379|kg|lb|abbr=on}}
}}`;
const CBR = `{{Infobox motorcycle
| name = Honda CBR600RR
| manufacturer = [[Honda]]
| class = [[Sport bike]]
| power = {{convert|118|hp|kW|abbr=on}}
}}`;

/** A Wikipedia that knows two articles: one reached by a redirect, one by a search. */
const fakeWikipedia: ApiGet = async (params) => {
  const titles = (params.titles ?? '').split('|').filter(Boolean);
  if (params.list === 'search') {
    return {
      query: {
        search: params.srsearch?.startsWith('Honda CBR600RA') ? [{ title: 'Honda CBR600RR' }] : [],
      },
    };
  }
  if (params.prop === 'revisions') {
    const text: Record<string, string> = { 'Honda Gold Wing': GOLD_WING, 'Honda CBR600RR': CBR };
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
              url: 'https://upload.wikimedia.org/x/Gold_Wing_2018.jpg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Gold_Wing_2018.jpg',
              mime: 'image/jpeg',
              extmetadata: {
                Artist: { value: 'A. Rider' },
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
          extract: `The ${title} is a motorcycle. It is made by Honda.`,
        })),
      },
    } as WikiResponse;
  }
  // Resolving titles: "Honda GL1800" redirects to the Gold Wing; nothing else is an article.
  return {
    query: {
      redirects: titles.includes('Honda GL1800')
        ? [{ from: 'Honda GL1800', to: 'Honda Gold Wing' }]
        : [],
      pages: titles.map((title) =>
        title === 'Honda GL1800' ? { title: 'Honda Gold Wing' } : { title, missing: true },
      ),
    },
  };
};

describe('collecting what each vehicle is', () => {
  it('reads the article a model’s name redirects to, or a search finds that names it', async () => {
    const models = await wikipedia(file, fakeWikipedia);
    expect(Object.keys(models).sort()).toEqual([
      '/motorcycles/honda/cbr600ra',
      '/motorcycles/honda/gl1800',
    ]);
    expect(models['/motorcycles/honda/gl1800']).toEqual({
      title: 'Honda Gold Wing',
      url: 'https://en.wikipedia.org/wiki/Honda_Gold_Wing',
      extract: 'The Honda Gold Wing is a motorcycle. It is made by Honda.',
      facts: [
        ['Production', '1974–present'],
        ['Engine', '1833 cc flat-six'],
        ['Weight', '379 kg'],
      ],
      photo: {
        src: 'https://upload.wikimedia.org/x/Gold_Wing_2018.jpg',
        page: 'https://commons.wikimedia.org/wiki/File:Gold_Wing_2018.jpg',
        artist: 'A. Rider',
        license: 'CC BY-SA 4.0',
      },
    });
    expect(models['/motorcycles/honda/cbr600ra'].facts).toEqual([
      ['Class', 'Sport bike'],
      ['Power', '118 hp'],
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
