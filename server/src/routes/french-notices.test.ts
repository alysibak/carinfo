import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { searchCars } from '../services/car.service.js';
import { allCanadianRecalls, noticesIn } from '../services/safety-records.service.js';

/** Every recall an answer lists: what has a number, a system and a notice. */
function recallsIn(value: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(value)) return value.flatMap(recallsIn);
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  const own = 'number' in record && 'system' in record && 'summary' in record ? [record] : [];
  return [...own, ...Object.values(record).flatMap(recallsIn)];
}

describe('recall notices in French', () => {
  const camry = searchCars({ query: '2018 toyota camry', limit: 1 }).results[0].id;
  const [newest] = allCanadianRecalls();
  const answers = [
    `/api/cars/${camry}/dashboard`,
    '/api/records/recalls',
    '/api/records/recalls/latest',
    `/api/records/recalls/${newest.date.slice(0, 7)}`,
    '/api/records/report',
    '/api/records/report/2025',
    '/api/vehicles',
    '/api/vehicles/heavy-duty',
    '/api/vehicles/heavy-duty/ford/f-250',
  ];

  it.each(answers)('%s gives them beside the English, for a page that asks', async (path) => {
    const french = recallsIn((await request(app).get(`${path}?lang=fr`)).body);
    expect(french.length).toBeGreaterThan(0);
    const without = french.filter((recall) => !recall.french);
    // Room for a recall one weekly file has and another held back does not.
    expect(without.length).toBeLessThanOrEqual(french.length * 0.1);
    // The English stays: the site reads in it which versions a recall covers.
    expect(french.every((recall) => recall.summary && recall.summary !== recall.french)).toBe(true);

    const english = recallsIn((await request(app).get(path)).body);
    expect(english.map((recall) => recall.number)).toEqual(french.map((recall) => recall.number));
    expect(english.some((recall) => 'french' in recall)).toBe(false);
  });

  it('has nearly every recall on file, in French', () => {
    const recalls = noticesIn('fr', allCanadianRecalls());
    const french = recalls.filter((recall) => recall.french);
    expect(french.length).toBeGreaterThan(recalls.length * 0.98);
    const read = french.filter((recall) =>
      /\b(?:véhicules?|sur|les|des|pourraient)\b/i.test(recall.french!),
    );
    expect(read.length).toBeGreaterThan(french.length * 0.98);
  });
});
