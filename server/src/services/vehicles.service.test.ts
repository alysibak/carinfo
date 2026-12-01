import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../app.js';
import { __setTemplateForTests } from '../seo/html-shell.js';
import { VEHICLE_KINDS, vehiclePath, vehicleSlug } from '../shared/vehicle-kinds.js';
import {
  getVehicleIndex,
  getVehicleKind,
  getVehicleMake,
  getVehicleModel,
  newestVehicleRecalls,
  searchVehicles,
  vehicleForVin,
  vehicleSuggestions,
  vehicleSitemapPages,
} from './vehicles.service.js';

/**
 * Against the records as built (scripts/build-vehicles.ts), on what a weekly
 * rebuild will not change: Harley-Davidson's Street Glide is a motorcycle with
 * recalls, filed under its code FLHX too.
 */
describe('other vehicles', () => {
  it('lists every kind with its makes, models and recalls', () => {
    const index = getVehicleIndex()!;
    expect(index.kinds.map((k) => k.kind)).toEqual(VEHICLE_KINDS.map((k) => k.slug));
    for (const kind of index.kinds) {
      expect(kind.makes, kind.kind).toBeGreaterThan(0);
      expect(kind.models, kind.kind).toBeGreaterThanOrEqual(kind.makes);
      expect(kind.recalls, kind.kind).toBeGreaterThan(0);
      expect(kind.topMakes.length, kind.kind).toBeGreaterThan(0);
    }
    expect(index.newest).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('gives a kind’s makes A to Z, each with its own address', () => {
    const page = getVehicleKind('motorcycles')!;
    const names = page.makes.map((m) => m.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
    const harley = page.makes.find((m) => m.slug === 'harley-davidson')!;
    expect(harley).toMatchObject({ name: 'Harley-Davidson', path: '/motorcycles/harley-davidson' });
    expect(harley.models).toBeGreaterThan(20);
    expect(getVehicleKind('cars')).toBeNull();
  });

  it('gives a make’s models with their years and recalls', () => {
    const page = getVehicleMake('motorcycles', 'harley-davidson')!;
    const glide = page.models.find((m) => m.slug === 'street-glide')!;
    expect(glide.path).toBe('/motorcycles/harley-davidson/street-glide');
    expect(glide.recalls).toBeGreaterThan(5);
    expect(glide.first).toBeLessThanOrEqual(2010);
    expect(glide.latest).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(getVehicleMake('motorcycles', 'no-such-make')).toBeNull();
  });

  it('gives a model’s recalls newest first, each with its years, and its years on file', () => {
    const page = getVehicleModel('motorcycles', 'harley-davidson', 'street-glide')!;
    expect(page.make.path).toBe('/motorcycles/harley-davidson');
    const dates = page.recalls.map((r) => r.date);
    expect(dates).toEqual([...dates].sort().reverse());
    for (const recall of page.recalls) {
      expect(recall.number).toMatch(/^\d{6,7}$/);
      expect(recall.years.length).toBeGreaterThan(0);
      expect(recall.summary.length).toBeGreaterThan(40);
      expect(recall.summary).not.toMatch(/<a\b|&amp;/);
    }
    const years = page.years.map((y) => y.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(page.first).toBe(years[0]);
    expect(page.last).toBe(years[years.length - 1]);
    for (const y of page.years) expect(y.recalls + y.complaints).toBeGreaterThan(0);
    expect(page.siblings.length).toBeGreaterThan(0);
    expect(page.siblings.every((s) => s.path.startsWith('/motorcycles/harley-davidson/'))).toBe(
      true,
    );
  });

  it('matches NHTSA’s complaints to a model by its maker’s code', () => {
    const page = getVehicleModel('motorcycles', 'harley-davidson', 'street-glide')!;
    expect(page.filedAs).toContain('FLHX');
    expect(Object.keys(page.complaints ?? {}).length).toBeGreaterThan(0);
  });

  it('puts the heavy-duty pickups EPA does not rate under their own kind', () => {
    const ford = getVehicleMake('heavy-duty', 'ford')!;
    expect(ford.models.map((m) => m.name)).toEqual(expect.arrayContaining(['F-250', 'F-350']));
    // The F-150 is a car page's.
    expect(ford.models.some((m) => /F-150/.test(m.name))).toBe(false);
  });

  it('finds a model by its name, its code or its make, across kinds', () => {
    expect(searchVehicles('street glide')[0]).toMatchObject({
      type: 'model',
      kind: 'motorcycles',
      path: '/motorcycles/harley-davidson/street-glide',
    });
    expect(searchVehicles('flhx')[0].path).toBe('/motorcycles/harley-davidson/street-glide');
    expect(searchVehicles('harley')[0]).toMatchObject({
      type: 'make',
      path: '/motorcycles/harley-davidson',
    });
    expect(searchVehicles('f-250')[0].path).toBe('/heavy-duty/ford/f-250');
    expect(searchVehicles('')).toEqual([]);
    expect(searchVehicles('zzzz qqqq')).toEqual([]);
  });

  it('gives the newest recalls, of every kind or of one, each to a year it takes in', () => {
    const latest = newestVehicleRecalls(undefined, 8);
    expect(latest).toHaveLength(8);
    const dates = latest.map((r) => r.date);
    expect(dates).toEqual([...dates].sort().reverse());
    for (const recall of latest) {
      expect(recall.models.length).toBeGreaterThan(0);
      expect(recall.path).toMatch(/^\/[a-z-]+\/[a-z0-9-]+\/[a-z0-9-]+\/\d{4}$/);
    }
    const seats = newestVehicleRecalls('car-seats', 3);
    expect(seats.every((r) => r.kind === 'car-seats')).toBe(true);
    expect(newestVehicleRecalls('cars')).toEqual([]);
  });

  it('finds a motorcycle, trailer or heavy pickup a VIN decodes to, and leaves cars alone', () => {
    expect(
      vehicleForVin({
        make: 'HARLEY-DAVIDSON',
        model: 'FLHX',
        year: 2014,
        vehicleType: 'MOTORCYCLE',
      }),
    ).toMatchObject({ path: '/motorcycles/harley-davidson/street-glide/2014' });
    expect(
      vehicleForVin({ make: 'FORD', model: 'F-250', year: 2012, vehicleType: 'TRUCK ' })?.path,
    ).toBe('/heavy-duty/ford/f-250/2012');
    expect(
      vehicleForVin({ make: 'HONDA', model: 'Civic', year: 2018, vehicleType: 'PASSENGER CAR' }),
    ).toBeNull();
  });

  it('lists every kind, make and model for the sitemap', () => {
    const pages = vehicleSitemapPages();
    expect(pages[0].path).toBe('/vehicles');
    expect(pages.map((p) => p.path)).toEqual(
      expect.arrayContaining([
        '/motorcycles',
        '/motorcycles/harley-davidson',
        '/motorcycles/harley-davidson/street-glide',
      ]),
    );
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });

  it('writes addresses as the pages do', () => {
    expect(vehicleSlug('Harley-Davidson')).toBe('harley-davidson');
    expect(vehicleSlug('MX Z')).toBe('mx-z');
    expect(vehicleSlug('Hélio')).toBe('helio');
    expect(vehiclePath('motorcycles', 'honda', 'gl1800', 2018)).toBe(
      '/motorcycles/honda/gl1800/2018',
    );
    expect(vehiclePath('tires')).toBe('/tires');
  });
});

describe('other vehicles API', () => {
  it('serves the kinds, a kind, a make and a model, and a JSON 404 for one not on file', async () => {
    const index = await request(app).get('/api/vehicles');
    expect(index.status).toBe(200);
    expect(index.body.data.kinds.length).toBe(VEHICLE_KINDS.length);
    expect(index.headers['vercel-cdn-cache-control']).toMatch(/max-age=\d+/);

    const kind = await request(app).get('/api/vehicles/motorcycles');
    expect(kind.status).toBe(200);
    expect(kind.body.data.makes.length).toBeGreaterThan(10);

    const make = await request(app).get('/api/vehicles/motorcycles/harley-davidson');
    expect(make.body.data.name).toBe('Harley-Davidson');

    const model = await request(app).get('/api/vehicles/motorcycles/harley-davidson/street-glide');
    expect(model.status).toBe(200);
    expect(model.body.data.recalls.length).toBeGreaterThan(5);

    const missing = await request(app).get('/api/vehicles/motorcycles/harley-davidson/no-such');
    expect(missing.status).toBe(404);
    expect(missing.body.success).toBe(false);
    expect((await request(app).get('/api/vehicles/cars')).status).toBe(404);
  });

  it('offers a make or model past the cars in the search box’s suggestions', async () => {
    expect(vehicleSuggestions('harle')[0]).toMatchObject({
      label: 'Harley-Davidson',
      path: '/motorcycles/harley-davidson',
      vehicle: { kind: 'motorcycles', type: 'make' },
    });
    expect(vehicleSuggestions('ci')).toEqual([]);
    const res = await request(app).get('/api/cars/search/suggestions?q=street%20glide');
    expect(res.status).toBe(200);
    expect(res.body.data.map((s: { path?: string }) => s.path)).toContain(
      '/motorcycles/harley-davidson/street-glide',
    );
  });

  it('searches by name', async () => {
    const res = await request(app).get('/api/vehicles/search?q=street%20glide');
    expect(res.status).toBe(200);
    expect(res.body.data[0].path).toBe('/motorcycles/harley-davidson/street-glide');
  });
});

describe('other vehicles’ pages before the app loads', () => {
  beforeAll(() =>
    __setTemplateForTests(
      '<!doctype html><html lang="en"><head><title>Generic</title></head><body><div id="root"></div></body></html>',
    ),
  );
  afterAll(() => __setTemplateForTests(undefined));

  it('serves each page with its own title and its records for crawlers', async () => {
    const hub = await request(app).get('/vehicles');
    expect(hub.status).toBe(200);
    expect(hub.text).toContain('href="/motorcycles"');

    const kind = await request(app).get('/motorcycles');
    expect(kind.text).toContain('<title>Motorcycles: recalls in Canada by make and model');
    expect(kind.text).toContain('href="/motorcycles/harley-davidson"');

    const model = await request(app).get('/motorcycles/harley-davidson/street-glide');
    expect(model.status).toBe(200);
    expect(model.text).toContain('<title>Harley-Davidson Street Glide recalls in Canada');
    expect(model.text).toContain('Transport Canada recall');

    const { years } = getVehicleModel('motorcycles', 'harley-davidson', 'street-glide')!;
    const year = years[years.length - 1].year;
    const page = await request(app).get(`/motorcycles/harley-davidson/street-glide/${year}`);
    expect(page.status).toBe(200);
    expect(page.text).toContain(`<title>${year} Harley-Davidson Street Glide recalls in Canada`);
  });

  it('sends capitals to the one address, and answers a page not on file with a 404', async () => {
    const res = await request(app).get('/motorcycles/Harley-Davidson');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/motorcycles/harley-davidson');
    const missing = await request(app).get('/motorcycles/harley-davidson/no-such-model');
    expect(missing.status).toBe(404);
    expect(missing.text).toContain('noindex');
    expect((await request(app).get('/motorcycles/harley-davidson/street-glide/1900')).status).toBe(
      404,
    );
  });

  it('leaves the other pages to their own routes', async () => {
    const res = await request(app).get('/makes');
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('recalls in Canada by make and model');
  });
});
