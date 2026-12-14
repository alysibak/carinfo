/**
 * Best used cars by budget: each model's better years whose estimated value
 * fits a budget, for one body or any. "Better" is by the model's own records,
 * never against another model's (they sold in different numbers): one of its
 * best years, or a year with no more owner complaints than its typical year.
 * A year to avoid is never listed, nor one too new to judge. The list runs
 * newest first, which a budget mostly decides; price, crash rating and fuel
 * use are shown, not weighed.
 */
import { familyYearPath } from './car.service.js';
import { recordDates } from './safety-records.service.js';
import { modelVerdicts, type VerdictRow } from './years-to-avoid.service.js';
import { avoidPageOf } from '../shared/avoid-path.js';
import type { BodyStyle, Car } from '../types/car.types.js';
import type {
  BestUsedIndex,
  BestUsedList,
  BestUsedModel,
  BestUsedYear,
} from '../types/best-used.types.js';

export type { BestUsedIndex, BestUsedList, BestUsedModel, BestUsedYear };

/** The budgets with a list, CAD. */
export const BUDGETS = [5000, 10000, 15000, 20000, 25000, 30000];

/** The bodies with a list, as the address names them; "cars" is every body. */
export const BODIES: Record<string, BodyStyle | null> = {
  cars: null,
  suvs: 'suv',
  sedans: 'sedan',
  pickups: 'truck',
  hatchbacks: 'hatchback',
  minivans: 'minivan',
  wagons: 'wagon',
  coupes: 'coupe',
};

/** The models a list shows; the rest are counted. */
const SHOWN = 40;
/** The years of one model a list names. */
const YEARS_SHOWN = 4;
/** Complaints keep coming in for about three years: as the verdict, too new to judge. */
const SETTLE_YEARS = 3;
const WEIGH_WITHIN_YEARS = 25;
const MPG_TO_L100 = 235.215;
const MILES_TO_KM = 1.609344;

/** "suvs-under-15000" → its body and budget; undefined for any other. */
export function parseBestUsedSlug(slug: string): { body: string; budget: number } | undefined {
  const match = /^([a-z]+)-under-(\d+)$/.exec(slug);
  if (!match || !(match[1] in BODIES)) return undefined;
  const budget = Number(match[2]);
  return BUDGETS.includes(budget) ? { body: match[1], budget } : undefined;
}

export const bestUsedSlug = (body: string, budget: number): string => `${body}-under-${budget}`;

/** A version's estimated value, where it has one worth a budget: not a thin market's. */
const valueOf = (car: Car): number | undefined =>
  car.price?.msrp && car.price.msrp > 0 && car.price.confidence !== 'low'
    ? car.price.msrp
    : undefined;

interface Fit {
  row: VerdictRow;
  year: BestUsedYear;
  cars: Car[];
}

function listFor(body: BodyStyle | null, budget: number, now: number) {
  const settled = now - SETTLE_YEARS + 1;
  const models: Array<{ make: string; name: string; modelPath: string; fits: Fit[] }> = [];
  for (const { modelPath, rows, verdict } of modelVerdicts()) {
    if (!verdict) continue;
    const best = new Set(verdict.best.map((row) => row.year));
    const avoid = new Set(verdict.avoid.map(({ row }) => row.year));
    const fits: Fit[] = [];
    for (const row of rows) {
      if (row.complaints == null || avoid.has(row.year)) continue;
      if (row.year >= settled || row.year <= now - WEIGH_WITHIN_YEARS) continue;
      const standing = best.has(row.year)
        ? 'best'
        : row.complaints <= verdict.typical
          ? 'fewer'
          : undefined;
      if (!standing) continue;
      const cars = row.entry.cars.filter((car) => !body || car.bodyStyle === body);
      const values = cars.map(valueOf).filter((value): value is number => value != null);
      if (!values.length) continue;
      const from = Math.min(...values);
      if (from >= budget) continue;
      fits.push({
        row,
        cars,
        year: {
          year: row.year,
          path: familyYearPath(row.entry),
          from,
          standing,
          complaints: row.complaints,
        },
      });
    }
    if (!fits.length) continue;
    fits.sort((a, b) => b.year.year - a.year.year);
    const { make, name } = rows[0].entry;
    models.push({ make, name, modelPath, fits });
  }
  const bestCount = (fits: Fit[]) => fits.filter((fit) => fit.year.standing === 'best').length;
  models.sort(
    (a, b) =>
      b.fits[0].year.year - a.fits[0].year.year ||
      bestCount(b.fits) - bestCount(a.fits) ||
      a.fits[0].year.from - b.fits[0].year.from ||
      a.make.localeCompare(b.make),
  );
  return models;
}

/** The newest year that fits, with what a buyer compares: crash rating, fuel use, recalls. */
function leadOf({ row, year, cars }: Fit): BestUsedModel['lead'] {
  const priced = cars.filter((car) => valueOf(car) != null);
  const burners = priced.filter((car) => car.engine.fuelType !== 'electric');
  const mpg = Math.max(0, ...burners.map((car) => car.fuelEconomy.combined ?? 0));
  const miles = Math.max(0, ...priced.map((car) => car.epa?.rangeMiles ?? 0));
  const stars = Math.max(0, ...priced.map((car) => car.safetyRating?.overall ?? 0));
  const cheapest = priced.reduce((a, b) => (valueOf(a)! <= valueOf(b)! ? a : b));
  return {
    ...year,
    bodyStyle: cheapest.bodyStyle,
    ...(stars > 0 ? { stars } : {}),
    ...(mpg > 0 ? { lPer100km: Math.round((MPG_TO_L100 / mpg) * 10) / 10 } : {}),
    ...(!burners.length && miles > 0 ? { rangeKm: Math.round(miles * MILES_TO_KM) } : {}),
    ...(row.recalls != null ? { recalls: row.recalls } : {}),
  };
}

/** One budget list: "suvs", 15000. Undefined for a body or budget with no list. */
export function bestUsed(
  body: string,
  budget: number,
  now = new Date().getFullYear(),
): BestUsedList | undefined {
  if (!(body in BODIES) || !BUDGETS.includes(budget)) return undefined;
  const models = listFor(BODIES[body], budget, now);
  const complaints = recordDates().complaints;
  return {
    body,
    budget,
    total: models.length,
    models: models.slice(0, SHOWN).map((model) => ({
      make: model.make,
      name: model.name,
      modelPath: model.modelPath,
      avoidPage: avoidPageOf(model.modelPath),
      years: model.fits.slice(0, YEARS_SHOWN).map((fit) => fit.year),
      lead: leadOf(model.fits[0]),
    })),
    ...(complaints ? { asOf: complaints } : {}),
  };
}

let indexCache: { source: unknown; value: BestUsedIndex } | null = null;

/** Every list, with how many models it holds. */
export function bestUsedIndex(now = new Date().getFullYear()): BestUsedIndex {
  const source = modelVerdicts();
  if (indexCache?.source === source) return indexCache.value;
  const counts: Record<string, number> = {};
  for (const [body, style] of Object.entries(BODIES)) {
    for (const budget of BUDGETS) {
      counts[bestUsedSlug(body, budget)] = listFor(style, budget, now).length;
    }
  }
  const value = { bodies: Object.keys(BODIES), budgets: BUDGETS, counts };
  indexCache = { source, value };
  return value;
}
