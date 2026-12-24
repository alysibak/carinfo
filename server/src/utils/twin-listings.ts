import type { Car } from '../types/car.types.js';

/**
 * EPA lists some configurations twice: two rows alike in every figure this
 * site shows, apart only in an engine note or test group it does not keep.
 * Each became a listing, so the 2022 Silverado's versions showed the same
 * 2.7L turbo pickup twice, and a search listed it twice.
 *
 * A twin keeps its record and its address, so a saved garage or an old link
 * still opens it, but it stands aside from every list: it is not counted,
 * searched or in the sitemap, and its page names the listing that stands for
 * both as the one to index.
 *
 * Twins share a make-model-year-trim ID (a variant's ends in -epa<row>) and
 * every field a reader sees. Only bookkeeping may differ: which source a
 * figure came from, and a CO2 figure a gram apart from test to test. A
 * premium-fuel rating or a mild hybrid sets a listing apart. The listing
 * with the plain ID stands for its twins, as links to it are the oldest;
 * failing that, the one with EPA's lowest row number, so the choice holds
 * from one rebuild to the next.
 */

const VARIANT = /-epa(\d+)$/;

/** Object keys in order, at every depth: two records alike print alike. */
function inOrder(_key: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** A listing as a reader sees it: the record less its bookkeeping. */
function asSeen(car: Car): string {
  const seen: Record<string, unknown> = { ...car, engine: { ...car.engine } };
  for (const key of ['id', 'epaId', 'provenance', 'twinOf']) delete seen[key];
  delete (seen.engine as Record<string, unknown>).horsepowerBasis;
  if (car.epa) {
    const epa: Record<string, unknown> = { ...car.epa };
    delete epa.co2;
    seen.epa = epa;
  }
  return JSON.stringify(seen, inOrder);
}

/** The plain ID first, then EPA's lowest row. */
function rank(car: Car): number {
  const variant = VARIANT.exec(car.id);
  return variant ? Number(variant[1]) : -1;
}

function groupBy(cars: Car[], keyOf: (car: Car) => string): Car[][] {
  const groups = new Map<string, Car[]>();
  for (const car of cars) {
    const key = keyOf(car);
    const group = groups.get(key);
    if (group) group.push(car);
    else groups.set(key, [car]);
  }
  return [...groups.values()];
}

/** The corpus, each twin marked with the ID of the listing that stands for it. */
export function markTwinListings(cars: Car[]): { cars: Car[]; twins: number } {
  const twinOf = new Map<string, string>();
  for (const sameId of groupBy(cars, (car) => car.id.replace(VARIANT, ''))) {
    if (sameId.length < 2) continue;
    for (const alike of groupBy(sameId, asSeen)) {
      if (alike.length < 2) continue;
      const [kept, ...twins] = [...alike].sort((a, b) => rank(a) - rank(b));
      for (const twin of twins) twinOf.set(twin.id, kept.id);
    }
  }
  if (!twinOf.size) return { cars, twins: 0 };
  return {
    cars: cars.map((car) => {
      const of = twinOf.get(car.id);
      return of ? { ...car, twinOf: of } : car;
    }),
    twins: twinOf.size,
  };
}
