import type { CarSpecs } from '../types/car.types.js';
import { isPorsche911 } from './porsche-911.js';
import { msg } from '../shared/wording.js';

/**
 * Cars whose used price is set by collectors, not by depreciation.
 *
 * The valuation model depreciates from a sticker price. For these that is the
 * wrong way round: they trade on auction results, condition and provenance,
 * and many are worth more than when new. The model put a 2005 Ford GT at
 * $10,500, a first-generation NSX at $12,000 and a Supra Turbo at $2,300,
 * several at "medium" or "high" confidence. Rather than print numbers that
 * are wrong by an order of magnitude, the site says it does not value them.
 *
 * The list is deliberately short: cars with a well-established collector
 * market. Add to it with the reason, not by lowering the bar.
 */

const REFERENCE_YEAR = new Date().getFullYear();

interface CollectorRule {
  test: (car: CarSpecs, age: number) => boolean;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const RULES: CollectorRule[] = [
  // Japanese performance icons of the 1990s–2000s.
  { test: (c) => same(c.make, 'Acura') && /^nsx/i.test(c.model) && c.year <= 2005 },
  { test: (c) => same(c.make, 'Toyota') && /^supra$/i.test(c.model) && c.year <= 1998 },
  { test: (c) => same(c.make, 'Mazda') && /^rx-7/i.test(c.model) && c.year <= 1995 },
  {
    test: (c) =>
      same(c.make, 'Nissan') && /^300zx/i.test(c.model) && c.engine.aspiration === 'turbocharged',
  },
  { test: (c) => same(c.make, 'Honda') && /^s2000/i.test(c.model) },
  // A 2015 Lancer Evolution lists around its US$34,000–$38,000 sticker, a
  // Final Edition near US$50,000 (Cars.com, September 2026).
  { test: (c) => same(c.make, 'Mitsubishi') && /^lancer evolution/i.test(c.model) },
  // EPA files the 209-car Subaru S209 under the make "STI"; it lists above
  // its US$64,000 sticker.
  { test: (c) => same(c.make, 'STI') },
  {
    test: (c) =>
      /^(mitsubishi|dodge)$/i.test(c.make) &&
      /^(3000 ?gt|stealth)/i.test(c.model) &&
      c.engine.aspiration === 'turbocharged',
  },
  // Air-cooled and track-special Porsches.
  { test: (c) => same(c.make, 'Porsche') && /^911/i.test(c.model) && c.year <= 1998 },
  {
    test: (c, age) => isPorsche911(c) && /\b(gt2|gt3)\b/i.test(c.model) && age >= 15,
  },
  // Porsche's limited-run 911s, which trade well above their sticker.
  {
    test: (c) => same(c.make, 'Porsche') && /^911 (r|s\/t|sport classic|speedster)$/i.test(c.model),
  },
  { test: (c) => same(c.make, 'Porsche') && /carrera gt|^918/i.test(c.model) },
  // The B7 RS4 (2007-08): a manual-only 420 hp V8 that trades on enthusiast
  // demand, well above what its age would give.
  { test: (c, age) => same(c.make, 'Audi') && /^rs ?4\b/i.test(c.model) && age >= 15 },
  // Alfa Romeo's 8C, 500 coupes and 500 Spiders (a 2009 Spider read $24,250).
  { test: (c) => same(c.make, 'Alfa Romeo') && /^8 ?c\b/i.test(c.model) },
  // Toyota built the first RAV4 EV for fleets and leases, and sold 328 to the
  // public in California in 2002; those left trade among enthusiasts, one on
  // eBay for $67,300 (Wikipedia; Green Car Congress, 2006).
  { test: (c) => same(c.make, 'Toyota') && /^rav4 ev\b/i.test(c.model) && c.year <= 2003 },
  // American collector cars.
  // SRT sold the 2013-14 Viper under its own name; one read $24,500.
  { test: (c) => /^(dodge|srt)$/i.test(c.make) && /^viper/i.test(c.model) },
  // The Australian-built Chevrolet SS (2014-17), a V8 sedan with a manual,
  // lists near or above its US$46,000 sticker (a 2017 averages US$50,577 on
  // Cars.com, September 2026); it read $19,500.
  { test: (c) => same(c.make, 'Chevrolet') && /^ss$/i.test(c.model) },
  { test: (c) => same(c.make, 'Ford') && /^gt(\s|$)/i.test(c.model) },
  { test: (c) => same(c.make, 'Ford') && /^bronco/i.test(c.model) && c.year <= 1996 },
  { test: (c) => same(c.make, 'Plymouth') && /^prowler/i.test(c.model) },
  // European exotics once they are twenty, and limited-run hypercars at any age.
  { test: (c, age) => /^(ferrari|lamborghini)$/i.test(c.make) && age >= 20 },
  {
    test: (c) =>
      same(c.make, 'Ferrari') &&
      /\b(f40|f50|f60|f80|enzo|laferrari|monza|daytona sp3)\b/i.test(c.model),
  },
  {
    test: (c) =>
      /mclaren/i.test(c.make) && /\b(p1|senna|speedtail|elva|sabre|mso hs)\b/i.test(c.model),
  },
  {
    test: (c) =>
      same(c.make, 'Lamborghini') && /\b(reventon|veneno|sian|countach)\b/i.test(c.model),
  },
  { test: (c) => same(c.make, 'Aston Martin') && /\b(valour|zagato)\b/i.test(c.model) },
  // The SLS now lists above its $200,000 sticker.
  { test: (c) => same(c.make, 'Mercedes-Benz') && /\b(slr|sls)\b/i.test(c.model) },
  { test: (c) => same(c.make, 'Lexus') && /\blfa\b/i.test(c.model) },
  { test: (c) => same(c.make, 'BMW') && /^z8/i.test(c.model) },
  // US-market Elises and Exiges (2005–11) list near or above their sticker.
  { test: (c) => same(c.make, 'Lotus') && /^(elise|exige)/i.test(c.model) },
  { test: (c) => /^(bugatti|bugatti rimac|pagani|koenigsegg)$/i.test(c.make) },
];

export const COLLECTOR_NOTE = msg(
  'Collector car. Its price follows auction results, condition and provenance, and often rises with age, so a depreciation model cannot estimate it. We do not value it, and running costs depend on how it is stored, insured and driven.',
);

export function isCollectorCar(car: CarSpecs): boolean {
  const age = Math.max(0, REFERENCE_YEAR - car.year);
  return RULES.some((rule) => rule.test(car, age));
}
