import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import {
  bulletinsFor,
  canadianRecallsFor,
  complaintRankFor,
  complaintsFor,
} from './safety-records.service.js';
import { getCarDashboard, getCarRecords } from './dashboard.service.js';
import { getAllCars, getModelYearOverview, modelLineKey, searchCars } from './car.service.js';
import { resolveDataFile } from '../utils/data-paths.js';

describe('safety records', () => {
  it('gives Transport Canada’s recalls for a model year, newest first, with their numbers', () => {
    const recalls = canadianRecallsFor('toyota|camry', 2018)!;
    expect(recalls.length).toBeGreaterThan(0);
    expect(recalls.every((r) => /^\d{7}$/.test(r.number) && r.summary.length > 20)).toBe(true);
    const dates = recalls.map((r) => r.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('counts NHTSA complaints, and says nothing for a model it cannot match', () => {
    expect(complaintsFor('honda|cr-v', 2017)!.complaints).toBeGreaterThan(500);
    expect(canadianRecallsFor('nobody|nothing', 2018)).toBeUndefined();
    expect(complaintsFor('nobody|nothing', 2018)).toBeUndefined();
  });

  it('ranks a year among its model’s years by complaints', () => {
    const years = Array.from({ length: 10 }, (_, i) => 2014 + i);
    // The 2017-2018 CR-V's engine oil complaints.
    expect(complaintRankFor('honda|cr-v', 2018, years)).toEqual({ position: 1, of: 10 });
    expect(complaintRankFor('honda|cr-v', 2020, years)!.position).toBeGreaterThan(2);
    // Too few years to rank, and none for a model it cannot match.
    expect(complaintRankFor('honda|cr-v', 2018, [2017, 2018])).toBeUndefined();
    expect(complaintRankFor('nobody|nothing', 2018, years)).toBeUndefined();
  });

  // The files are keyed by the site's own model names. A model renamed in
  // car.service.ts left its records under the old one: the 2005 Town and
  // Country went from two recalls and 857 complaints to none, and its page
  // said so. The README's "Public records" says how to rebuild them.
  it.each(['recalls-canada', 'complaints', 'investigations', 'bulletins'])(
    'files each record in %s under a model year the site lists',
    (name) => {
      const listed = new Set(getAllCars().map((car) => `${modelLineKey(car)}|${car.year}`));
      const { byLine } = JSON.parse(readFileSync(resolveDataFile(`${name}.json`)!, 'utf8')) as {
        byLine: Record<string, unknown>;
      };
      const lost = Object.keys(byLine).filter((key) => !listed.has(key));
      // Room for a car that EPA or NRCan drops between two weekly rebuilds.
      expect(lost.length, `Under no car: ${lost.join(', ')}`).toBeLessThanOrEqual(2);
    },
  );

  it('gives a car’s records in brief, for the garage', () => {
    const [crv] = searchCars({ query: '2017 honda cr-v', limit: 1 }).results;
    const records = getCarRecords(crv.id)!;
    expect(records.recalls).toBeGreaterThan(0);
    expect(records.complaints).toBeGreaterThan(500);
    expect(records.complaintPart).toBe('ENGINE');
    expect(getCarRecords('no-such-car')).toBeNull();
  });

  it('gives the makers’ service bulletins for a model year, warranty extensions among them', () => {
    // The 2016 Rogue's CVT warranty extension.
    const rogue = bulletinsFor('nissan|rogue', 2016)!;
    expect(rogue.total).toBeGreaterThan(100);
    expect(rogue.shown.some((b) => b.kind === 'warranty' && /\bCVT\b/.test(b.summary))).toBe(true);
    expect(rogue.shown.length).toBeLessThanOrEqual(12);
    // Each says something: no bare "Service Bulletin", no recall paperwork.
    expect(rogue.shown.every((b) => !/^service bulletin\.?$/i.test(b.summary))).toBe(true);
    expect(bulletinsFor('nobody|nothing', 2018)).toBeUndefined();
  });

  it('reaches the car’s page', () => {
    const [camry] = searchCars({ query: '2018 toyota camry', limit: 1 }).results;
    const dashboard = getCarDashboard(camry.id)!;
    expect(dashboard.recalls?.length).toBeGreaterThan(0);
    expect(dashboard.complaints?.complaints).toBeGreaterThan(0);
    expect(dashboard.bulletins?.total).toBeGreaterThan(0);
    expect(dashboard.recordDates?.bulletins).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('says where the year stands in its model page’s verdict', () => {
    // The 2014 Cherokee's transmission: one of the Cherokee years to watch out for.
    const [cherokee] = searchCars({ query: '2014 jeep cherokee', limit: 1 }).results;
    expect(getCarDashboard(cherokee.id)!.yearStanding).toBe('avoid');
    // And its year page, which lists the year's versions.
    expect(getModelYearOverview('jeep', 'cherokee', 2014)?.yearStanding).toBe('avoid');
    const [newest] = searchCars({
      query: `${new Date().getFullYear()} toyota rav4`,
      limit: 1,
    }).results;
    if (newest?.year === new Date().getFullYear()) {
      expect(getCarDashboard(newest.id)!.yearStanding).toBe('too-new');
    }
  });

  it('says a car’s engine was new that year where most of its year’s versions had it new', () => {
    // The 2017 CR-V's 1.5 L turbo, on half its versions; the 2.4 L carried on.
    const crv = getModelYearOverview('honda', 'cr-v', 2017)!.cars;
    const turbo = crv.find((car) => car.engine.aspiration === 'turbocharged')!;
    const carried = crv.find((car) => !car.engine.aspiration)!;
    expect(getCarDashboard(turbo.id)!.newThisYear).toEqual(['engine']);
    expect(getCarDashboard(carried.id)!.newThisYear).toBeUndefined();
    // The 2001 F-150 Lightning: one version in sixteen, and on EPA's lists
    // before 2001 without its supercharger. Nothing said.
    const lightning = getModelYearOverview('ford', 'f-150', 2001)!.cars.find(
      (car) => car.engine.aspiration === 'supercharged',
    )!;
    expect(getCarDashboard(lightning.id)!.newThisYear).toBeUndefined();
  });
});
