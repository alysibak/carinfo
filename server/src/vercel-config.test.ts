import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { RETIRED_VEHICLE_KINDS, VEHICLE_KINDS } from './shared/vehicle-kinds.js';

/**
 * Vercel refuses a deployment outright, before building, when a function's
 * file pattern runs past 256 characters: every deploy failed in a second.
 */
describe('vercel.json', () => {
  it('keeps each function’s file patterns within the 256 characters Vercel accepts', () => {
    const config = JSON.parse(readFileSync(join(__dirname, '../../vercel.json'), 'utf8')) as {
      functions?: Record<string, Record<string, unknown>>;
    };
    for (const [name, fn] of Object.entries(config.functions ?? {})) {
      for (const key of ['includeFiles', 'excludeFiles']) {
        const pattern = fn[key];
        if (typeof pattern === 'string') {
          expect(pattern.length, `${name} ${key}`).toBeLessThanOrEqual(256);
        }
      }
    }
  });

  // Left out, a file is there on a laptop and missing on the live site, where
  // the server goes on as if it held nothing.
  it('ships every data file the server reads', () => {
    const config = JSON.parse(readFileSync(join(__dirname, '../../vercel.json'), 'utf8')) as {
      functions: Record<string, { includeFiles: string }>;
    };
    const { includeFiles } = config.functions['api/index.ts'];
    const shipped = /server\/data\/\{([^}]+)\}\.json/.exec(includeFiles)![1].split(',');
    // Joined into cars-ready.json when the site is built, not read once it runs.
    const joined = [
      'cars',
      'canadian-specs',
      'car-photos',
      'curated-maker-specs',
      'epa-enrichment',
      'horsepower-enrichment',
    ];
    const data = readdirSync(join(__dirname, '../data')).map((file) => file.replace(/\.json$/, ''));
    const read = new Set(
      (readdirSync(__dirname, { recursive: true }) as string[])
        .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
        .flatMap((file) => [
          ...readFileSync(join(__dirname, file), 'utf8').matchAll(/'([a-z-]+)\.json'/g),
        ])
        .map(([, name]) => name)
        .filter((name) => data.includes(name) && name !== 'site-stats' && !joined.includes(name)),
    );
    expect(read.size).toBeGreaterThan(5);
    expect([...read].filter((name) => !shipped.includes(name))).toEqual([]);
  });

  it('sends every page the server renders for search engines to the server', () => {
    const config = JSON.parse(readFileSync(join(__dirname, '../../vercel.json'), 'utf8')) as {
      rewrites: Array<{ source: string; destination: string }>;
    };
    // Vercel takes the first rewrite that matches; the last sends the rest
    // to the app's shell, which has no page summary.
    const destination = (path: string) =>
      config.rewrites.find((rule) => new RegExp(`^${rule.source}$`).test(path))?.destination;
    const pages = [
      '/car/toyota-rav4-2019-rav4-automatic-s8',
      '/models/toyota/rav4',
      '/models/honda/civic/2024',
      '/makes',
      '/makes/toyota',
      '/compare',
      '/compare/honda-civic-vs-toyota-corolla',
      '/vehicles',
      // Every kind past the cars, and a kind's model year.
      ...VEHICLE_KINDS.map((kind) => `/${kind.slug}`),
      '/heavy-duty/ford/f-250/2012',
      // The kinds no longer covered: the function answers that they are gone.
      ...RETIRED_VEHICLE_KINDS.map((slug) => `/${slug}`),
      '/motorcycles/harley-davidson/street-glide',
      '/problems',
      '/problems/transmission',
      '/recalls',
      '/recalls/2026-10',
      '/investigations',
      '/years-to-avoid',
      '/best-used',
      '/recall-report',
      '/recall-report/2025',
      '/best-used/suvs-under-15000',
      '/years-to-avoid/toyota/rav4',
    ];
    for (const path of pages) {
      expect(destination(path), path).toBe('/api/index');
      expect(destination(`${path}/`), `${path}/`).toBe('/api/index');
    }
    // The recalls feed is the server's too.
    expect(destination('/recalls.xml')).toBe('/api/index');
    // The app's own pages and files stay with the app.
    expect(destination('/search')).toBe('/index.html');
    expect(destination('/assets/index.js')).toBeUndefined();
  });
});
