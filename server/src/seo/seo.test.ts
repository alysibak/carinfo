import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Car } from '../types/car.types.js';
import app from '../app.js';
import { getAllCars } from '../services/car.service.js';
import { escapeHtml, serializeJsonLd } from './html.js';
import { __setTemplateForTests, absolutizeShareImage, renderShell } from './html-shell.js';
import { vehicleSeo } from './vehicle-seo.js';

const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta
      name="description"
      content="generic description"
    />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="generic" />
    <meta
      property="og:description"
      content="generic og"
    />
    <meta name="twitter:title" content="generic" />
    <title>Generic title</title>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

function car(overrides: Partial<Car> = {}): Car {
  return {
    id: 'toyota-camry-2024',
    make: 'Toyota',
    model: 'Camry',
    year: 2024,
    provenance: {},
    engine: { fuelType: 'hybrid', displacement: 2.5, cylinders: 4 },
    fuelEconomy: { city: 51, highway: 49, combined: 50 },
    transmission: { type: 'cvt' },
    driveType: 'FWD',
    bodyStyle: 'sedan',
    ...overrides,
  };
}

const jsonLdOf = (html: string) =>
  JSON.parse(html.match(/<script type="application\/ld\+json" data-ssr>([\s\S]*?)<\/script>/)![1]);

describe('escaping', () => {
  it('escapes markup-significant characters', () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;',
    );
  });

  it('keeps JSON-LD from closing its script element', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>');
  });
});

describe('renderShell', () => {
  const original = process.env.SITE_URL;
  beforeEach(() => {
    process.env.SITE_URL = 'https://carinfo.example';
  });
  afterAll(() => {
    process.env.SITE_URL = original;
  });

  it('replaces the generic head tags instead of duplicating them', () => {
    const html = renderShell(TEMPLATE, vehicleSeo(car()));
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html.match(/property="og:title"/g)).toHaveLength(1);
    expect(html).toContain('<title>2024 Toyota Camry | CarInfo</title>');
    expect(html).not.toContain('generic');
    // The app bundle must survive untouched.
    expect(html).toContain('src="/assets/index-abc.js"');
  });

  it('writes a “$” in a page’s text as it is', () => {
    // "$&" and "$'" pasted the shell's own markup into the title.
    const odd = "Camry $& $' $$ $1";
    const html = renderShell(TEMPLATE, {
      ...vehicleSeo(car({ model: odd })),
      bodyHtml: `<p>${escapeHtml(odd)}</p>`,
    });
    expect(html).toContain(`<title>2024 Toyota ${escapeHtml(odd)} | CarInfo</title>`);
    expect(html).toContain(`<div id="root"><p>${escapeHtml(odd)}</p></div>`);
    expect(html.match(/<\/head>/g)).toHaveLength(1);
  });

  it('adds an absolute canonical and og:url', () => {
    const html = renderShell(TEMPLATE, vehicleSeo(car()));
    expect(html).toContain(
      '<link rel="canonical" href="https://carinfo.example/car/toyota-camry-2024" data-ssr />',
    );
    expect(html).toContain(
      'property="og:url" content="https://carinfo.example/car/toyota-camry-2024"',
    );
  });

  it('omits absolute URLs rather than guessing when no site URL is configured', () => {
    delete process.env.SITE_URL;
    const saved = [process.env.APP_ORIGIN, process.env.VERCEL_PROJECT_PRODUCTION_URL];
    delete process.env.APP_ORIGIN;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    try {
      const html = renderShell(TEMPLATE, vehicleSeo(car()));
      expect(html).not.toContain('rel="canonical"');
      expect(html).not.toContain('og:url');
    } finally {
      if (saved[0]) process.env.APP_ORIGIN = saved[0];
      if (saved[1]) process.env.VERCEL_PROJECT_PRODUCTION_URL = saved[1];
    }
  });

  it('renders a crawlable summary inside #root for the SPA to replace', () => {
    const html = renderShell(TEMPLATE, vehicleSeo(car()));
    expect(html).toMatch(/<div id="root"><main class="seo-prerender"><h1>2024 Toyota Camry<\/h1>/);
    expect(html).toContain('<dd>4.7 L/100 km combined</dd>');
    // The line under the name, as the page shows it: the trim EPA's name gives, then the gearbox.
    const xle = renderShell(TEMPLATE, vehicleSeo(car({ model: 'RAV4 AWD XLE', bodyStyle: 'suv' })));
    expect(xle).toContain('<p>XLE · CVT. Specifications from the U.S. EPA');
  });

  it('neutralizes hostile vehicle data everywhere it lands', () => {
    const hostile = car({
      model: `Camry"><script>alert(1)</script>`,
      trim: `</script><img src=x onerror=alert(2)>`,
    });
    const html = renderShell(TEMPLATE, vehicleSeo(hostile));
    expect(html).not.toMatch(/<script>alert/);
    expect(html).not.toMatch(/<img src=x/);
    // …while the data itself survives intact in the structured data.
    expect(jsonLdOf(html).model).toBe(hostile.model);
  });
});

describe('vehicle structured data', () => {
  it('describes the car with schema.org Car terms', () => {
    const ld = vehicleSeo(car()).jsonLd!;
    expect(ld).toMatchObject({
      '@type': 'Car',
      name: '2024 Toyota Camry',
      vehicleModelDate: '2024',
      fuelEfficiency: { value: 50, unitText: 'mpg' },
      driveWheelConfiguration: 'https://schema.org/FrontWheelDriveConfiguration',
    });
  });

  it('labels electric efficiency as MPGe', () => {
    const ld = vehicleSeo(
      car({
        engine: { fuelType: 'electric' },
        fuelEconomy: { city: 130, highway: 110, combined: 120 },
      }),
    ).jsonLd!;
    expect(ld.fuelEfficiency).toMatchObject({ value: 120, unitText: 'MPGe' });
  });

  it('names a mild hybrid by its fuel, and an automated manual as one', () => {
    const page = vehicleSeo(
      car({
        engine: { fuelType: 'gasoline', mildHybrid: true },
        transmission: { type: 'automatic', description: 'Automatic (AM-S7)' },
      }),
    );
    expect(page.description).toContain('gasoline mild hybrid');
    expect(page.bodyHtml).toContain('Gasoline mild hybrid');
    expect(page.bodyHtml).toContain('7-Speed Automated Manual');
  });

  it('never presents an estimated price as an offer', () => {
    const ld = vehicleSeo(car({ price: { msrp: 32000, isEstimated: true } })).jsonLd!;
    expect(ld).not.toHaveProperty('offers');
    expect(JSON.stringify(ld)).not.toContain('32000');
  });
});

describe('SEO routes', () => {
  let sample: Car;
  let other: Car;

  beforeAll(() => {
    __setTemplateForTests(TEMPLATE);
    [sample, other] = getAllCars().filter((c) => c.make === 'Honda' && c.year === 2022);
  });
  afterAll(() => __setTemplateForTests(undefined));

  it('serves a vehicle page with its own metadata', async () => {
    const res = await request(app).get(`/car/${sample.id}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain(
      `<title>${escapeHtml(`${sample.year} ${sample.make} ${sample.model}`)} | CarInfo</title>`,
    );
    expect(jsonLdOf(res.text)['@type']).toBe('Car');
    expect(res.headers['cache-control']).toMatch(/s-maxage/);
  });

  it('says in a car page’s summary what its model page’s verdict says of the year', async () => {
    const cherokee = getAllCars().find(
      (c) => c.make === 'Jeep' && c.year === 2014 && /^cherokee/i.test(c.model),
    )!;
    const res = await request(app).get(`/car/${cherokee.id}`);
    expect(res.text).toContain('One of the Jeep Cherokee years to watch out for.');
    expect(res.text).toContain('<a href="/models/jeep/cherokee#which-year">Which year to buy</a>');
  });

  it('answers an unknown vehicle with a real 404, marked noindex', async () => {
    const res = await request(app).get('/car/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.text).toContain('<meta name="robots" content="noindex" data-ssr />');
  });

  // As typed, or as another site links: the page's own address, the query
  // kept. A car or a model's years to avoid in capitals was "not found".
  it('leads an address in capitals or with a trailing slash to the page’s own', async () => {
    const cases: Array<[string, string]> = [
      [`/car/${sample.id.toUpperCase()}?ref=x`, `/car/${sample.id}?ref=x`],
      [`/car/${sample.id}/`, `/car/${sample.id}`],
      ['/models/Honda/Civic', '/models/honda/civic'],
      ['/models/honda/civic/', '/models/honda/civic'],
      ['/models/Honda/Civic/2022', '/models/honda/civic/2022'],
      ['/years-to-avoid/Honda/Civic', '/years-to-avoid/honda/civic'],
      ['/makes/Honda?y=2', '/makes/honda?y=2'],
      ['/problems/Transmission?body=suv', '/problems/transmission?body=suv'],
      ['/best-used/SUVs-under-15000', '/best-used/suvs-under-15000'],
    ];
    for (const [asked, own] of cases) {
      const res = await request(app).get(asked);
      expect(res.status, asked).toBe(301);
      expect(res.headers.location, asked).toBe(own);
    }
    expect((await request(app).get('/models/honda/civic')).status).toBe(200);
  });

  it('leads a model page that went to what took its place', async () => {
    const res = await request(app).get('/models/ferrari/ferrari');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/makes/ferrari');
    expect((await request(app).get('/models/ferrari/f355')).status).toBe(200);
  });

  it('revalidates to 304', async () => {
    const first = await request(app).get(`/car/${sample.id}`);
    const second = await request(app)
      .get(`/car/${sample.id}`)
      .set('if-none-match', first.headers.etag);
    expect(second.status).toBe(304);
  });

  it('gives shared compare links a descriptive preview and a normalized canonical', async () => {
    process.env.SITE_URL = 'https://carinfo.example';
    const res = await request(app).get(`/compare?cars=${other.id},${sample.id},${other.id}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain(' vs ');
    expect(res.text).toContain(
      `/compare?cars=${encodeURIComponent(other.id)},${encodeURIComponent(sample.id)}`,
    );
    expect(res.text).toContain('content="noindex"');
  });

  it('serves a model page that links every year and the rivals’ pages', async () => {
    const res = await request(app).get('/models/toyota/camry');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/<title>Toyota Camry: every year, 1995–20\d\d \| CarInfo<\/title>/);
    const ld = jsonLdOf(res.text);
    expect(ld['@type']).toBe('CollectionPage');
    expect(ld.mainEntity.numberOfItems).toBeGreaterThan(25);
    // Multi-config years link to the model-year page; rivals to their model pages.
    expect(res.text).toContain('<a href="/models/toyota/camry/2024">2024 Toyota Camry</a>');
    expect(res.text).toContain('<a href="/models/honda/accord">Honda Accord</a>');
    expect(res.text).toContain('/models/toyota/camry');
    // The Camry is not on Équité's list of the most stolen.
    expect(res.text).not.toContain('Theft in Canada');
  });

  it('says where Équité ranks a model among Canada’s most stolen', async () => {
    const res = await request(app).get('/models/toyota/rav4');
    expect(res.status).toBe(200);
    expect(res.text).toContain(
      'The Toyota RAV4 was the most stolen vehicle in Canada in 2024, by Équité Association’s count.',
    );
  });

  it('links a year to watch out for to the model’s years ranked by its part', async () => {
    const res = await request(app).get('/models/jeep/cherokee');
    expect(res.text).toContain(
      '<a href="/problems/transmission?model=jeep/cherokee">mostly the transmission and drivetrain</a>',
    );
  });

  it('answers an unknown model with a real 404, marked noindex', async () => {
    const res = await request(app).get('/models/toyota/flying-car');
    expect(res.status).toBe(404);
    expect(res.text).toContain('<meta name="robots" content="noindex" data-ssr />');
  });

  it('serves a model-year page that lists each configuration', async () => {
    const res = await request(app).get('/models/honda/civic/2024');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>2024 Honda Civic | CarInfo</title>');
    expect(res.text).toMatch(/versions on file/);
    expect(res.text).toContain('<a href="/models/honda/civic">');
    expect(res.text).toMatch(/<a href="\/car\/honda-civic[^"]*">/);
    const lonely = await request(app).get('/models/honda/civic/1995');
    // A year with one configuration has no dedicated page.
    if (lonely.status === 404) {
      expect(lonely.text).toContain('<meta name="robots" content="noindex" data-ssr />');
    }
  });

  it('serves a match-up head to head, indexed, with both cars and the other pairs', async () => {
    process.env.SITE_URL = 'https://carinfo.example';
    const res = await request(app).get('/compare/toyota-rav4-vs-honda-cr-v');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/<title>Toyota RAV4 vs Honda CR-V \(20\d\d\) \| CarInfo<\/title>/);
    expect(res.text).not.toContain('content="noindex"');
    expect(res.text).toContain(
      '<link rel="canonical" href="https://carinfo.example/compare/toyota-rav4-vs-honda-cr-v"',
    );
    expect(res.text).toMatch(/<h2><a href="\/car\/toyota-rav4[^"]*">20\d\d Toyota RAV4<\/a><\/h2>/);
    expect(res.text).toContain('<a href="/models/honda/cr-v">Every year of the Honda CR-V</a>');
    expect(res.text).toContain(
      '<a href="/compare/toyota-rav4-vs-mazda-cx-5">Toyota RAV4 vs Mazda CX-5</a>',
    );
    expect(jsonLdOf(res.text).mainEntity.numberOfItems).toBe(2);
    // How they differ, in sentences, leading the description too.
    expect(res.text).toContain('<h2>How they differ</h2>');
    expect(res.text).toMatch(
      /<meta name="description" content="The Toyota RAV4 uses less fuel: from \d/,
    );
  });

  it('sends the other order, capitals or a trailing slash to the one address', async () => {
    for (const url of [
      '/compare/honda-cr-v-vs-toyota-rav4',
      '/compare/Toyota-RAV4-vs-Honda-CR-V',
      '/compare/toyota-rav4-vs-honda-cr-v/',
    ]) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(301);
      expect(res.headers.location, url).toBe('/compare/toyota-rav4-vs-honda-cr-v');
    }
  });

  it('serves any two models, kept out of the index, and 404s a model not on file', async () => {
    const pair = await request(app).get('/compare/toyota-camry-vs-honda-civic');
    expect(pair.status).toBe(200);
    expect(pair.text).toContain('Toyota Camry vs Honda Civic');
    expect(pair.text).toContain('content="noindex"');
    for (const url of [
      '/compare/toyota-camry-vs-flying-car',
      '/compare/toyota-camry-vs-toyota-camry',
    ]) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(404);
      expect(res.text, url).toContain('<meta name="robots" content="noindex" data-ssr />');
    }
  });

  it('links a model page to the match-ups it is in', async () => {
    const res = await request(app).get('/models/honda/cr-v');
    expect(res.text).toContain(
      '<a href="/compare/toyota-rav4-vs-honda-cr-v">Toyota RAV4 vs Honda CR-V</a>',
    );
  });

  it('serves the plain SPA shell for a compare with fewer than two known cars', async () => {
    // On Vercel /compare is rewritten to the function; this must not 404.
    for (const url of ['/compare', '/compare?cars=nope', `/compare?cars=${sample.id}`]) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(200);
      expect(res.text, url).toContain('<title>Generic title</title>');
    }
  });

  it('falls through entirely when the client has not been built', async () => {
    __setTemplateForTests(null);
    try {
      const res = await request(app).get(`/car/${sample.id}`);
      // Nothing of ours rendered; the request reached whatever comes next
      // (the SPA in production, Express's default 404 here).
      expect(res.text).not.toContain('application/ld+json');
      expect(res.text).not.toContain('| CarInfo</title>');
    } finally {
      __setTemplateForTests(TEMPLATE);
    }
  });
});

describe('share image', () => {
  const withImage = TEMPLATE.replace(
    '</head>',
    '<meta property="og:image" content="/og-image.png" />\n' +
      '<meta name="twitter:image" content="/og-image.png" />\n</head>',
  );

  it('is absolute on server-rendered pages when the origin is known', () => {
    const saved = process.env.SITE_URL;
    process.env.SITE_URL = 'https://carinfo.example';
    try {
      const html = renderShell(withImage, vehicleSeo(car()));
      expect(html).toContain('property="og:image" content="https://carinfo.example/og-image.png"');
      expect(html).toContain('name="twitter:image" content="https://carinfo.example/og-image.png"');
    } finally {
      process.env.SITE_URL = saved;
    }
  });

  it('is the car’s own photo where it has one', () => {
    const photographed = {
      ...car(),
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/C.jpg/500px-C.jpg',
        page: 'https://commons.wikimedia.org/wiki/File:C.jpg',
        credit: 'Jane Doe, CC BY-SA 4.0',
        caption: '2022 Honda Civic Touring sedan',
        generation: 'Honda Civic (eleventh generation)',
      },
    };
    const seo = vehicleSeo(photographed);
    const html = renderShell(withImage, seo);
    expect(html).not.toContain('og-image.png');
    expect(html).toContain(`property="og:image" content="${photographed.photo.src}"`);
    expect(html).toContain(`name="twitter:image" content="${photographed.photo.src}"`);
    expect(html).toContain('content="Photo: 2022 Honda Civic Touring sedan"');
    expect(seo.jsonLd?.image).toBe(photographed.photo.src);
  });

  it('stays relative without an origin, and rewriting twice changes nothing', () => {
    expect(absolutizeShareImage(withImage, null)).toBe(withImage);
    const once = absolutizeShareImage(withImage, 'https://carinfo.example');
    expect(absolutizeShareImage(once, 'https://carinfo.example')).toBe(once);
  });
});
