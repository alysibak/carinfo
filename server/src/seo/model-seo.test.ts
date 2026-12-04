import { describe, expect, it } from 'vitest';
import { modelSeo, modelYearSeo } from './model-seo.js';
import type { Car, ModelOverview } from '../types/car.types.js';

const overview: ModelOverview = {
  make: 'Acura',
  name: 'MDX',
  path: '/models/acura/mdx',
  first: 2016,
  last: 2026,
  onSale: true,
  lead: { id: 'acura-mdx-2026' } as unknown as Car,
  years: [],
  generations: [],
  rivals: [],
};

describe('model page for search engines', () => {
  it('lists what NHTSA is looking into now, with the years each covers', () => {
    const seo = modelSeo({
      ...overview,
      investigations: [
        {
          id: 'EA26007',
          kind: 'EA',
          opened: '2026-11-13',
          component: 'ELECTRICAL SYSTEM',
          subject: 'No Restart After Auto Start/Stop Engages',
          years: [[2024, 2026]],
        },
        {
          id: 'PE25008',
          kind: 'PE',
          opened: '2025-08-20',
          component: 'ENGINE',
          subject: 'ENGINE FAILURE',
          years: [
            [2016, 2018],
            [2020, 2020],
          ],
        },
      ],
    });
    expect(seo.bodyHtml).toContain('<h2>Under investigation now</h2>');
    expect(seo.bodyHtml).toContain(
      '<li>2024–2026: No Restart After Auto Start/Stop Engages (Engineering analysis EA26007, opened 2026-11-13)</li>',
    );
    expect(seo.bodyHtml).toContain('<li>2016–2018, 2020: Engine failure');
    expect(seo.bodyHtml).toContain('<a href="/investigations">Every open investigation</a>');
  });

  it('says nothing of investigations where none are open', () => {
    expect(modelSeo(overview).bodyHtml).not.toContain('Under investigation');
  });

  it('says on a year page what the verdict says of the year', () => {
    const seo = modelYearSeo({
      make: 'Jeep',
      name: 'Cherokee',
      path: '/models/jeep/cherokee/2014',
      modelPath: '/models/jeep/cherokee',
      year: 2014,
      summary: {
        year: 2014,
        carId: 'cherokee-2014',
        configurations: 8,
        complaints: 2652,
        complaintPart: 'POWER TRAIN',
        fuelTypes: ['gasoline'],
        bodyStyles: ['suv'],
      },
      cars: [],
      yearStanding: 'avoid',
    });
    const sentence =
      'One of the Jeep Cherokee years to watch out for: 2,652 owner complaints, mostly the transmission and drivetrain.';
    expect(seo.description).toContain(sentence);
    expect(seo.bodyHtml).toContain(
      `<p>${sentence} <a href="/models/jeep/cherokee#which-year">Which year to buy</a></p>`,
    );
  });

  it('lists what owners complain of across the model’s years, each to its ranking', () => {
    const seo = modelSeo({
      ...overview,
      problems: [
        { slug: 'transmission', label: 'Transmission and drivetrain', complaints: 5609, years: 18 },
      ],
    });
    expect(seo.bodyHtml).toContain('<h2>What Acura MDX owners complain of</h2>');
    expect(seo.bodyHtml).toContain(
      '<li><a href="/problems/transmission?model=acura/mdx">Transmission and drivetrain</a>: 5,609 owner complaints over 18 model years</li>',
    );
  });
});
